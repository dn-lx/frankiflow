import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { blockExternalNetwork } from './helpers.mjs';

const mock=readFileSync(new URL('./admin-backend.mock.js',import.meta.url),'utf8');
const shots=process.env.ADMIN_SHOTS;
const shot=async(page,name)=>{if(shots){await page.waitForTimeout(1100);await page.screenshot({path:`${shots}/${test.info().project.name}-${name}.png`})}};

async function open(page,{lang='de',signIn=true}={}){
  await blockExternalNetwork(page);
  await page.route('**/assets/backend.js*',route=>route.fulfill({contentType:'text/javascript',body:mock}));
  await page.addInitScript(value=>{if(!localStorage.getItem('frankiflow-lang'))localStorage.setItem('frankiflow-lang',value)},lang);
  page.problems=[];page.on('pageerror',e=>page.problems.push(e.message));
  await page.goto('/admin/');
  if(signIn){
    await page.locator('#loginPassword').fill('correct');await page.locator('#loginSubmit').click();
    await expect(page.locator('#loginView')).toBeHidden();
    await expect(page.locator('#statLeads')).toHaveText('2');
  }
}
async function go(page,panel){
  if(await page.locator('#navOpen').isVisible())await page.locator('#navOpen').click();
  await page.locator(`.admin-nav [data-panel=${panel}]`).click();
  await expect(page.locator(`[data-panel-view=${panel}]`)).toBeVisible();
}
const writes=page=>page.evaluate(()=>window.__writes);
const toast=(page,text)=>expect(page.locator('.toast').filter({hasText:text}).last()).toBeVisible();

test('sign-in: wrong password, show password, sign in, stay signed in, sign out',async({page})=>{
  await open(page,{signIn:false});
  await expect(page.locator('#loginForm')).toBeVisible();await shot(page,'login');
  const password=page.locator('#loginPassword'),toggle=page.locator('.password-toggle');
  await password.fill('wrong');await toggle.click();
  await expect(password).toHaveAttribute('type','text');await expect(toggle).toHaveAttribute('aria-pressed','true');await expect(toggle).toHaveAttribute('aria-label','Passwort verbergen');
  await page.locator('#loginSubmit').click();
  await expect(page.locator('#loginNotice')).toHaveText('E-Mail oder Passwort ist nicht richtig.');await expect(password).toHaveAttribute('type','password');
  await page.locator('#loginLang [data-lang=en]').click();
  await expect(page.locator('.login-card h2')).toHaveText('Sign in');await shot(page,'login-en');
  await password.fill('correct');await password.press('Enter');
  await expect(page.locator('#panelTitle')).toHaveText('Overview');await expect(page.locator('#loginView')).toBeHidden();
  await page.reload();await expect(page.locator('#adminEmail')).toHaveText('info@frankiflow.de');
  if(await page.locator('#navOpen').isVisible())await page.locator('#navOpen').click();
  await page.locator('#logoutBtn').click();await expect(page.locator('#loginForm')).toBeVisible();
  expect(page.problems).toEqual([]);
});

test('every panel fits the screen in both languages, without the retired service',async({page})=>{
  test.setTimeout(120000);
  await open(page);
  for(const lang of ['de','en']){
    await page.locator(`#topActions [data-lang=${lang}]`).click();
    for(const panel of ['dashboard','leads','statistics','site','photos','pricing','checklists','config']){
      await go(page,panel);await shot(page,`${panel}-${lang}`);
      const found=await page.evaluate(()=>({wide:document.documentElement.scrollWidth-innerWidth,text:document.body.innerText,values:[...document.querySelectorAll('input,textarea')].map(x=>x.value).join(' ')}));
      expect(found.wide,`${panel} ${lang}`).toBeLessThanOrEqual(0);
      expect(found.text+found.values).not.toMatch(/Wohnungsreinigung|home cleaning|undefined|\[object/i);
    }
  }
  expect(page.problems).toEqual([]);
});

test('enquiries: search, details, status',async({page})=>{
  await open(page);await go(page,'leads');
  await expect(page.locator('.leads .lead')).toHaveCount(6);
  await expect(page.locator('.leads .lead').nth(1)).toContainText('<b>Ben</b> Muster');
  await expect(page.locator('.leads .lead').nth(4)).toContainText('Frühere Leistung');
  await page.locator('#leadSearch').fill('beispiel gmbh');await expect(page.locator('.leads .lead')).toHaveCount(1);
  await page.locator('.lead-row').click();await expect(page.locator('.lead-body')).toContainText('Bitte montags vor 8 Uhr.');await expect(page.locator('.lead-body')).toContainText('1× pro Woche');await shot(page,'lead-open');
  await page.locator('[data-lead-status]:visible').selectOption('quoted');await toast(page,'Status geändert');
  expect((await writes(page)).at(-1)).toMatchObject({table:'frankiflow_quote_requests',op:'update',value:{status:'quoted'},filters:[['id','l1']]});
  await expect(page.locator('#navLeads')).toHaveText('1');
  await page.locator('#leadSearch').fill('');await page.locator('[data-lead-filter=won]').click();await expect(page.locator('.leads .lead')).toHaveCount(1);
});

test('website: texts, sizes and sections are saved',async({page})=>{
  await open(page);await go(page,'site');
  await page.locator('[name=hero_title]').fill('Neuer Titel');await page.locator('#headerLogoSizeNumber').fill('150');
  await expect(page.locator('#headerHeightAppliedValue')).toHaveText('150');await expect(page.locator('#siteForm')).toHaveClass(/dirty/);
  await page.locator('#siteForm [type=submit]').click();await toast(page,'Texte gespeichert');
  let last=(await writes(page)).at(-1);
  expect(last.value).toMatchObject({hero_title:'Neuer Titel',hero_title_en:'Cleanliness you can see.',hero_title_size_px:64,header_logo_width_px:150,header_height_px:100});
  await expect(page.locator('#siteForm')).not.toHaveClass(/dirty/);
  await expect(page.locator('[data-section-visible=process]')).not.toBeChecked();
  await page.locator('.toggle').filter({hasText:'Galerie'}).click();
  await page.locator('[data-cms-tab=faq]').click();await page.locator('#addFaqItemV2').click();
  await page.locator('#saveCmsV2').click();await toast(page,'Jede Frage braucht');
  for(const name of ['question-de','answer-de','question-en','answer-en'])await page.locator(`[data-faq-${name}]`).last().fill('Neu '+name);
  await page.locator('#topActions [data-lang=en]').click();
  await expect(page.locator('[data-faq-answer-en]').last()).toHaveValue('Neu answer-en');await shot(page,'faq');
  await page.locator('#saveCmsV2').click();await toast(page,'Sections saved');
  last=(await writes(page)).at(-1);
  expect(last.value.section_visibility).toMatchObject({process:false,why:true,gallery:false,hero:true});
  expect(last.value.faq_items).toHaveLength(2);expect(last.value.faq_items[0].answer_de).toBe('Büroreinigung, Treppenhausreinigung.');
});

test('photos: upload, opening image, delete',async({page})=>{
  await open(page);await go(page,'photos');
  await expect(page.locator('.photo')).toHaveCount(4);await expect(page.locator('#photoCategory option')).toHaveCount(7);
  await page.locator('#photoFile').setInputFiles('public/assets/img/desk-800.webp');await expect(page.locator('#photoPreview')).toBeVisible();
  await page.locator('#photoTitle').fill('Neues Foto');await page.locator('#photoCategory').selectOption('hero');await expect(page.locator('#useAsHero')).toBeChecked();
  await page.locator('#photoForm [type=submit]').click();await toast(page,'Foto hochgeladen');
  await expect(page.locator('#photoTitle')).toHaveValue('');await expect(page.locator('.photo')).toHaveCount(5);
  expect((await writes(page)).map(x=>x.table+' '+x.op)).toEqual(['storage upload','frankiflow_gallery insert','frankiflow_site_settings update']);
  await page.locator('[data-hero=p2]').click();await toast(page,'Startbild geändert');await expect(page.locator('.photo').filter({hasText:'Treppenhaus'}).first().locator('.badge')).toBeVisible();
  await page.locator('[data-delete-photo=p1]').click();await shot(page,'confirm');await page.locator('#confirmDialog [value=no]').click();await expect(page.locator('.photo')).toHaveCount(5);
  await page.locator('[data-delete-photo=p1]').click();await page.locator('#confirmDialog [value=yes]').click();await expect(page.locator('.photo')).toHaveCount(4);
});

test('prices: saved, retired service kept in the database, error shown',async({page})=>{
  await open(page);await go(page,'pricing');
  await expect(page.locator('[data-service]')).toHaveCount(5);
  await page.locator('[data-service=buero] .service-base').fill('42');await page.locator('#topActions [data-lang=en]').click();
  await expect(page.locator('[data-service=buero] .service-base')).toHaveValue('42');
  await page.locator('#pricingConfigForm [type=submit]').click();await toast(page,'Prices saved');
  const saved=Object.fromEntries((await writes(page)).map(x=>[x.value.key,x.value.value]));
  expect(Object.keys(saved)).toHaveLength(9);expect(saved.service_settings.services.buero.base_1m).toBe(42);
  expect(saved.service_settings.services.wohnung).toEqual({label:'Alte Leistung',base_1m:35,enabled:true});
  expect(saved.contract_settings).toEqual({months:[1,3,6,9,12,24],base_reduction_pct:{1:0,3:2,6:4,9:6,12:8,24:12}});
  await page.evaluate(()=>{window.__failWrites=true});await page.locator('#pricingConfigForm [type=submit]').click();await toast(page,'permission denied');
});

test('checklists: edit, unsaved changes, save',async({page})=>{
  await open(page);await go(page,'checklists');
  await expect(page.locator('[data-checklist-service]')).toHaveText(['Büroreinigung','Airbnb','Objektbetreuung','Fenster']);
  await page.locator('[data-item-add="0"]').click();await page.locator('#saveChecklist').click();await toast(page,'Bitte alle Titel');
  await page.locator('[data-item-field=de][data-section="0"]').last().fill('Lüften');await page.locator('[data-item-field=en][data-section="0"]').last().fill('Air the room');
  await page.locator('[data-checklist-service=airbnb]').click();await page.locator('#confirmDialog [value=no]').click();
  await page.locator('#saveChecklist').click();await toast(page,'Checkliste gespeichert');
  expect((await writes(page)).at(-1)).toMatchObject({table:'frankiflow_checklists',filters:[['service_key','buero']]});
  await page.locator('[data-checklist-service=airbnb]').click();await expect(page.locator('#checklistLabelDe')).toHaveValue('Airbnb');
  await page.locator('[data-checklist-service=objektbetreuung]').click();await page.locator('[data-item-field=de]').first().fill('Rundgang');
  await page.locator('#saveChecklist').click();await expect.poll(async()=>(await writes(page)).at(-1).filters).toEqual([['service_key','objektbetreuung']]);
});

test('backup: export and restore',async({page})=>{
  await open(page);await go(page,'config');
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#exportBtn').click()]);
  const backup=JSON.parse(readFileSync(await download.path(),'utf8'));
  expect(backup.format).toBe('frankiflow-config-v3-checklists');expect(backup.site_settings.id).toBeUndefined();expect(backup.checklists).toHaveLength(4);
  await page.locator('#importFile').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await page.locator('#importBtn').click();await page.locator('#confirmDialog [value=yes]').click();
  await expect(page.locator('#importNotice')).toHaveText('Sicherung eingespielt.');
  expect((await writes(page)).map(x=>x.table)).toEqual(['frankiflow_site_settings',...Array(9).fill('pricing_config'),...Array(4).fill('frankiflow_checklists')]);
});

test('a notice appears when the connection library cannot be loaded',async({page})=>{
  await blockExternalNetwork(page);await page.route('**/assets/backend.js*',route=>route.abort());
  await page.goto('/admin/');
  await expect(page.locator('#loginNotice')).toContainText('konnte nicht geladen werden');
});

test('statistics: live and develop separately, periods, heat map on the real page',async({page})=>{
  test.slow();
  await open(page);await go(page,'statistics');
  const panel=page.locator('[data-panel-view=statistics]');
  await expect(panel.locator('#statNumbers .empty')).toContainText('Live-Website');
  await panel.locator('[data-value=develop]').click();
  await expect(panel.locator('.kpi strong').first()).toHaveText('168');
  await expect(panel).toContainText('Frankfurt am Main');await expect(panel).toContainText('Österreich');
  await shot(page,'statistics-numbers');
  await panel.locator('[data-value="365"]').click();
  await expect.poll(()=>page.evaluate(()=>window.__statistics.at(-1))).toEqual({site:'develop',days:365,page:'/'});
  const heat=page.frameLocator('#heatFrame');
  await expect(heat.locator('#heat i').first()).toBeAttached();
  await expect(heat.locator('h1')).toBeAttached();
  const spot=await heat.locator('#heat i').last().evaluate(el=>({y:el.getBoundingClientRect().top+scrollY,end:document.getElementById('start').getBoundingClientRect().bottom+scrollY}));
  expect(spot.y).toBeLessThan(spot.end);
  await panel.locator('#statHeat').scrollIntoViewIfNeeded();await panel.locator('#heatStage').scrollIntoViewIfNeeded();await shot(page,'statistics-heat');
  await panel.locator('[data-value=time]').click();
  await expect(heat.locator('#heat section')).toHaveCount(12);
  expect(await panel.locator('.card').evaluateAll(cards=>cards.filter(x=>x.offsetWidth&&x.scrollWidth>x.clientWidth+1).map(x=>x.innerText.slice(0,40)))).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
  await panel.locator('[data-area=kontakt]').click();await shot(page,'statistics-time');
  await panel.locator('[data-value=desktop]').click();await expect(heat.locator('#heat section')).toHaveCount(12);await shot(page,'statistics-time-desktop');
  await panel.locator('#heatPage').selectOption('/calculator/');
  await expect(panel.locator('#heatTable .empty')).toBeVisible();
  await panel.locator('#statOwn').check();
  expect(await page.evaluate(()=>localStorage.getItem('frankiflow-no-statistics'))).toBe('1');
  expect(page.problems).toEqual([]);
});
