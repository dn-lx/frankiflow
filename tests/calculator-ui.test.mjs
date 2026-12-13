import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
const read=p=>readFileSync(p,'utf8').replace(/\r\n/g,'\n');
// Split files are asserted as one source, in load order.
const CALCULATOR_JS=['app-v3','text','shared','print','pdf'].map(n=>`calculator-${n}.js`);
const CSS_PARTS={
  'frontend-refresh':['frontend-refresh','frontend-refresh-calculator'],
  'shared-site-header':['shared-site-header','shared-site-shell'],
  'v2-redesign':['v2-redesign','v2-redesign-calculator','v2-redesign-phone']
};
const readCss=name=>CSS_PARTS[name].map(part=>read(`public/assets/${part}.css`)).join('');
const calculatorJs=()=>CALCULATOR_JS.map(name=>read(`public/assets/${name}`)).join('\n');
const headerCss=()=>readCss('shared-site-header');
const v2Css=()=>readCss('v2-redesign');

test('About Us is a homepage accordion only',()=>{assert.equal(existsSync('public/about/index.html'),false);const home=read('public/index.html');const js=read('public/assets/homepage-about-nav.js');const shared=read('public/assets/shared-site-header.js');assert.match(home,/id="about"/);assert.match(home,/id="aboutAccordion"/);assert.match(shared,/about:\[en\?'About Us':'Über uns',home\+'#about'/);assert.doesNotMatch(home,/href="\/about\/"/);assert.match(js,/slice\(0,3\)/);assert.match(js,/<details class=/);assert.doesNotMatch(js,/padStart|about-page-story-head/)});
test('Homepage and Calculator mount one shared public navigation',()=>{
  const shared=read('public/assets/shared-site-header.js');
  const css=headerCss();
  for(const p of ['public/index.html','public/en/index.html','public/calculator/index.html']){
    const html=read(p);
    assert.match(html,/data-shared-header/);
    assert.match(html,/shared-site-header\.js\?v=/);
    assert.match(html,/shared-site-header\.css\?v=/);
    assert.doesNotMatch(html,/calculator-site-header|header-nav\.js/);
  }
  assert.match(shared,/navOrder=\['home','services','about','calculator','faq','contact'\]/);
  assert.match(shared,/calculator:\[en\?'Calculator':'Preisrechner','\/calculator\/'/);
  assert.doesNotMatch(shared,/calcpura|frankiholz|stay\.frankiflow/i);
  assert.match(css,/grid-template-columns:minmax\(170px,1fr\) auto minmax\(170px,1fr\)/);
});

test('calculator page loads exactly one primary controller',()=>{const html=read('public/calculator/index.html');assert.match(html,/calculator-app-v3\.js\?v=/);assert.doesNotMatch(html,/calculator\.js\?v=/);assert.doesNotMatch(html,/calculator-runtime-fix\.js\?v=/);assert.equal((html.match(/createClient/g)||[]).length,0)});
test('calculator controller wires print, contact and checklist buttons',()=>{const js=calculatorJs(),html=read('public/calculator/index.html');for(const id of ['printQuote','requestService','viewChecklist','quoteRequestModal','checklistPreview'])assert.match(html,new RegExp(`id="${id}"`));assert.match(js,/estimate_print_started/);assert.match(js,/printDoc\('quote'\)/);assert.match(js,/addEventListener\('click',openServiceRequest\)/);assert.match(js,/addEventListener\('click',toggleChecklist\)/)});
test('contact with quotation sends admin and customer email events',()=>{const js=calculatorJs();assert.match(js,/event_type:'admin_enquiry'/);assert.match(js,/attach_quote:true/);assert.match(js,/event_type:'enquiry_received'/);assert.match(js,/frankiflow_quote_requests/)});
test('print includes logo, organisation and founder',()=>{const js=calculatorJs();assert.match(js,/frankiflow-full-transparent-1024\.png/);assert.match(js,/FrankiFlow Gebäudereinigung &amp; Objektbetreuung/);assert.match(js,/Inura Devasurendra/);assert.doesNotMatch(js,/FrankiFlow Unternehmensdaten/);assert.match(js,/await waitForImages\(sheet\)/)});
test('admin exposes editable window contract reductions',()=>{assert.match(read('public/admin/index.html'),/id="windowContractGrid"/);const js=read('public/assets/admin-base.js');assert.match(js,/data-window-contract/);assert.match(js,/contract_reduction_pct:windowReductions/)});
test('language switch is handled by the single controller and persists selection',()=>{const js=calculatorJs();assert.match(js,/localStorage\.setItem\('frankiflow-lang',lang\)/);assert.match(js,/\.language-switch \[data-lang\]/);assert.match(js,/const prev=n\.value\|\|'yes'/)});
test('calculator has immediate static defaults before remote pricing loads',()=>{const html=read('public/calculator/index.html');assert.match(html,/id="frequency"><option value="weekly1">1× pro Woche<\/option>/);assert.match(html,/id="contractMonths"><option value="1">1 Monat<\/option>/)});
test('single controller renders styled summary rows and total per visit',()=>{const js=calculatorJs();assert.match(js,/class="breakdown-row"/);assert.match(js,/Gesamt \/ Termin/);assert.match(js,/Total \/ visit/);assert.match(js,/result\.visitTotal/)});
test('window cleaning is a per-visit add-on in engine and UI',()=>{const app=calculatorJs(),engine=read('public/assets/calculator-engine.js');assert.match(app,/t\('windowCleaning'\).*visitWord/);assert.match(app,/result\.windowCharge/);assert.match(engine,/floorVisit\+equipmentVisit\+\(s\.windows\?windowCharge:0\)/);assert.match(engine,/monthly=round2\(visitTotal\*visits\)/)});
test('checklist uses database data with built-in fallback and responsive CSS',()=>{const app=calculatorJs(),checklists=read('public/assets/checklists.js'),css=read('public/assets/calculator.css');assert.match(app,/frankiflow_checklists/);assert.match(app,/applyChecklistRows/);assert.match(app,/localizeChecklistSections/);assert.match(app,/renderChecklistPreview/);for(const key of ['buero','wohnung','airbnb','treppenhaus','deep','windows'])assert.match(checklists,new RegExp(`\\b${key}:`));assert.match(css,/\.checklist-screen-items/);assert.match(css,/grid-template-columns:repeat\(2/);assert.match(css,/@media\(max-width:700px\)/)});
test('calculator page retains mobile live-price island',()=>{const html=read('public/calculator/index.html'),island=read('public/assets/calculator-mobile-island.js');assert.match(html,/calculator-mobile-island\.js\?v=/);assert.match(island,/mobile-price-island/);assert.match(island,/MutationObserver/)});
test('calculator controller syncs the V2 mobile live-price rail',()=>{const app=calculatorJs(),html=read('public/calculator/index.html');assert.match(html,/id="mobileVisitPrice"/);assert.match(html,/id="mobileMonthPrice"/);assert.match(app,/mobileVisitPrice/);assert.match(app,/mobileMonthPrice/);assert.match(app,/money\(result\.visitTotal\)/);assert.match(app,/money\(result\.monthly\)/)});
test('config does not auto-start stale calculator side-effect modules',()=>{const cfg=read('public/assets/config.js');assert.doesNotMatch(cfg,/calculator-overrides|calculator-mobile-island|calculator-header-revert/)});

test('shared header has route navigation without CalcPura or FrankiHolz links',()=>{
  const calc=read('public/calculator/index.html');
  const shared=read('public/assets/shared-site-header.js');
  assert.doesNotMatch(shared,/calc-nav-price|Buy calculator for your business|Preisrechner für Ihr Unternehmen kaufen/);
  assert.match(shared,/home:\[en\?'Home':'Startseite'/);
  assert.match(shared,/calculator:\[en\?'Calculator':'Preisrechner','\/calculator\/'/);
  assert.doesNotMatch(calc,/calcpura|frankiholz|stay\.frankiflow/i);
});

test('quotation includes property area and supports direct PDF download',()=>{
  const js=calculatorJs(),html=read('public/calculator/index.html');
  assert.match(html,/id="downloadQuote"/);
  assert.match(js,/downloadQuote:'Kostenschätzung direkt herunterladen'/);
  assert.match(js,/downloadQuote:'Download estimate PDF'/);
  assert.match(js,/Reinigungsfläche':'Floor area'/);
  assert.match(js,/Glasfläche':'Glass area'/);
  assert.match(js,/jspdf@4\.2\.1/);
  assert.match(js,/doc\.save\(/);
  assert.match(js,/addEventListener\('click',downloadQuotePdf\)/);
});

test('print CSS avoids fixed A4-height boxes that create Safari blank pages',()=>{
  const css=read('public/assets/calculator.css');
  assert.doesNotMatch(css,/\.print-document\{[^}]*height:297mm/);
  assert.doesNotMatch(css,/\.print-checklist-document\{[^}]*height:297mm/);
  assert.match(css,/\.print-sheet>\*:last-child\{break-after:auto!important;page-break-after:auto!important\}/);
  assert.match(css,/\.print-company-footer\{position:static/);
});

test('both quotation paths show area prominently and use canonical FrankiFlow logo',()=>{
  const js=calculatorJs();
  assert.match(js,/frankiflow-full-transparent-1024\.png/);
  assert.match(js,/Reinigungsfläche':'Floor area'/);
  assert.match(js,/Glasfläche':'Glass area'/);
  assert.match(js,/areaValue=Number\(calc\.windowOnly\?calc\.windowArea:calc\.area\)/);
  assert.match(js,/print-service-intro[\s\S]*m²/);
});

test('direct PDF checklist uses branded two-column card layout',()=>{
  const js=calculatorJs();
  assert.match(js,/function pdfChecklistCardHeight/);
  assert.match(js,/function pdfDrawChecklistCard/);
  assert.match(js,/const cardW=86,gap=6/);
  assert.match(js,/pdfChecklistHeader/);
  assert.match(js,/pdfAddLogo\(doc,logo/);
  assert.match(js,/roundedRect\(x,y,width,height/);
});

test('direct quotation PDF has structured client and price cards',()=>{
  const js=calculatorJs();
  assert.match(js,/roundedRect\(143,8,51,22/);
  assert.match(js,/roundedRect\(16,37,178,20/);
  assert.match(js,/frankiflow-full-transparent-1024\.png/);
});

test('print pagination is iOS-safe and only breaks when a following print page exists',()=>{const css=read('public/assets/calculator.css'),js=calculatorJs();assert.match(css,/\.print-sheet\{[^}]*min-height:0!important[^}]*height:auto!important/s);assert.match(css,/\.print-document\{[^}]*height:auto;min-height:296mm[^}]*break-inside:avoid-page[^}]*overflow:visible[^}]*display:flex[^}]*flex-direction:column/s);assert.match(css,/\.print-checklist-document\{[^}]*height:auto;min-height:296mm[^}]*break-before:auto;page-break-before:auto[^}]*overflow:visible[^}]*display:flex[^}]*flex-direction:column/s);assert.match(css,/\.has-following-print-page\{break-after:page!important;page-break-after:always!important\}/);assert.match(js,/print-document\$\{includeChecklist\?' has-following-print-page':''\}/);assert.match(js,/print-checklist-document\$\{i<groups\.length-1\?' has-following-print-page':''\}/);});


test('every browser-print page anchors the company footer to the bottom without fixed page height',()=>{const css=read('public/assets/calculator.css'),js=calculatorJs();assert.match(css,/\.print-document\{[^}]*height:auto;min-height:296mm[^}]*display:flex[^}]*flex-direction:column/s);assert.match(css,/\.print-checklist-document\{[^}]*height:auto;min-height:296mm[^}]*display:flex[^}]*flex-direction:column/s);assert.match(css,/\.print-company-footer\{[^}]*position:static[^}]*margin-top:auto[^}]*border-top:/s);assert.doesNotMatch(css,/\.print-document\{[^}]*;height:29[67]mm(?:;|})/s);assert.doesNotMatch(css,/\.print-checklist-document\{[^}]*;height:29[67]mm(?:;|})/s);assert.match(js,/print-checklist-note[\s\S]*\$\{companyFooter\(''\)\}/);assert.match(js,/pdfFooter\(doc\);doc\.addPage/);assert.match(js,/pdfFooter\(doc\);\n\}/);});


test('shared public header supplies balanced product navigation everywhere',()=>{
  const shared=read('public/assets/shared-site-header.js');
  const css=headerCss();
  const de=read('public/index.html'),en=read('public/en/index.html'),calc=read('public/calculator/index.html');
  for(const html of [de,en,calc]){
    assert.match(html,/data-shared-header/);
    assert.match(html,/shared-site-header\.js\?v=/);
  }
  assert.match(shared,/data-shared-nav/);
  assert.match(css,/@media\(max-width:1120px\)/);
});

test('Homepage and Calculator use the same V2 content rail',()=>{
  const v2=v2Css();
  const shared=headerCss();
  assert.match(v2,/\.container\{width:min\(1240px,calc\(100% - 48px\)\)\}/);
  assert.match(v2,/\.calc-container\{width:min\(1240px,calc\(100% - 48px\)\)\}/);
  assert.match(shared,/\.site-header \.nav\{/);
});


test('homepage binds navigation before awaiting remote content',()=>{const js=read('public/assets/app-base.js');const enhanced=read('public/assets/app-enhancements.js');const bind=js.lastIndexOf("mountLanguageSwitch($('.nav-actions'),{prepend:true});initI18n();");const wait=js.lastIndexOf('await Promise.allSettled([loadSite(),loadHeaderLogoWidth()])');assert.ok(bind>=0);assert.ok(wait>=0);assert.ok(bind<wait);});

test('contact form handler does not depend on the CDN database client',()=>{const form=read('public/assets/contact-form.js');assert.doesNotMatch(form,/pricing\.js|backend\.js|esm\.sh/);assert.match(form,/document\.addEventListener\('submit',sendEnquiry\);/);for(const path of ['public/index.html','public/en/index.html']){assert.match(read(path),/<form class="contact-form" id="quoteForm" method="post">/);assert.match(read(path),/\/assets\/contact-form\.js\?v=/);}});


test('shared mobile navigation is local and loaded before page controllers',()=>{
  const nav=read('public/assets/shared-site-header.js');
  const de=read('public/index.html'),en=read('public/en/index.html'),calc=read('public/calculator/index.html');
  assert.doesNotMatch(nav,/\bimport\b/);
  assert.match(nav,/classList\.toggle\('open'\)/);
  assert.match(nav,/\/calculator\//);
  for(const html of [de,en]){
    const navIndex=html.indexOf('/assets/shared-site-header.js');
    const appIndex=html.indexOf('/assets/app.js');
    assert.ok(navIndex>=0);assert.ok(appIndex>=0);assert.ok(navIndex<appIndex);
  }
  const sharedIndex=calc.indexOf('/assets/shared-site-header.js');
  const calcIndex=calc.indexOf('/assets/calculator-app-v3.js');
  assert.ok(sharedIndex>=0);assert.ok(calcIndex>=0);assert.ok(sharedIndex<calcIndex);
});

test('V2 calculator engine matches the deployed live pricing formula',()=>{
  const engine=read('public/assets/calculator-engine.js');
  assert.match(engine,/const gradient=Number\(cfg\.service_settings\?\.gradient_per_sqm\|\|0\)/);
  assert.match(engine,/const base=Number\(service\.base_1m\|\|0\)/);
  assert.doesNotMatch(engine,/calibrated_base_1m|service\.gradient_per_sqm/);
});

test('V2 public pages do not leak literal backslash-n text',()=>{
  for(const path of ['public/index.html','public/en/index.html','public/calculator/index.html']){
    assert.doesNotMatch(read(path),/\\n/);
  }
});


test('Calculator and generated documents explain estimate before final quotation',()=>{
  const html=read('public/calculator/index.html'),js=calculatorJs();
  assert.match(html,/Wichtig: unverbindliche Kostenschätzung/);
  assert.match(html,/ersten Vor-Ort-Termin/);
  assert.match(js,/KOSTENSCHÄTZUNG/);
  assert.match(js,/NON-BINDING ESTIMATE/);
  assert.match(js,/prüfen und vermessen wir die tatsächlichen Flächen/);
  assert.match(js,/verify and measure the actual areas/);
  assert.match(js,/Besichtigung & genaues Angebot anfragen/);
  assert.match(js,/Request site visit & final quotation/);
});

test('print mode hides the live Calculator and CalcPura marketing before the estimate sheet',()=>{
  const css=read('public/assets/calculator.css');
  assert.match(css,/@media print\{[\s\S]*\.site-header,\.site-footer,\[data-shell-content\]>main,[\s\S]*\.calc-business-cta,[\s\S]*\.print-sheet\{display:block!important/s);
  assert.match(css,/\.print-estimate-note\{/);
});


test('shared footer shell is identical across Homepage and Preisrechner',()=>{
  const shared=read('public/assets/shared-site-header.js');
  const css=headerCss();
  for(const p of ['public/index.html','public/en/index.html','public/calculator/index.html']){
    const html=read(p);
    assert.match(html,/footer class="site-footer" data-shared-footer/);
    assert.doesNotMatch(html,/class="calc-footer"/);
  }
  assert.match(shared,/function footerMarkup/);
  assert.match(shared,/Frankfurt am Main, Nürnberg &amp; Umgebung/);
  assert.match(shared,/Frankfurt, Nuremberg &amp; surrounding areas/);
  assert.match(shared,/Preisrechner öffnen ↗/);
  assert.match(css,/\/\* Shared FrankiFlow public footer \*\//);
});

test('German public UI uses Preisrechner while English keeps Calculator',()=>{
  const de=read('public/index.html'),en=read('public/en/index.html'),calc=calculatorJs(),shared=read('public/assets/shared-site-header.js');
  assert.doesNotMatch(de,/>[^<]*Calculator[^<]*</);
  assert.match(de,/FrankiFlow Preisrechner/);
  assert.match(en,/FrankiFlow Calculator/);
  assert.match(calc,/FRANKIFLOW PREISRECHNER/);
  assert.match(calc,/FRANKIFLOW CALCULATOR/);
  assert.match(shared,/en\?'Calculator':'Preisrechner'/);
});


test('public header uses Admin-controlled compact geometry without square logo forcing',()=>{
  const css=headerCss();
  const settings=read('public/assets/header-logo-settings.js');
  assert.match(css,/height:var\(--ff-header-height\)!important/);
  assert.match(css,/width:var\(--ff-header-logo-width\)!important/);
  assert.match(css,/height:auto!important/);
  assert.doesNotMatch(css,/height:152px!important/);
  assert.doesNotMatch(css,/width:144px!important/);
  assert.match(settings,/DEFAULT_WIDTH=90/);
  assert.match(settings,/DEFAULT_HEADER_HEIGHT=100/);
});

test('Home and Preisrechner content live inside a persistent shell',()=>{
  const router=read('public/assets/shared-shell-router.js');
  for(const p of ['public/index.html','public/en/index.html','public/calculator/index.html']){
    const html=read(p);
    assert.match(html,/data-shell-content/);
    assert.match(html,/shared-shell-router\.js\?v=/);
  }
  assert.match(router,/history\.pushState/);
  assert.match(router,/data-shell-content/);
  assert.match(router,/showOnly/);
});


test('Admin promotion settings are the public source of truth',()=>{
  const admin=read('public/assets/admin-base.js');
  const home=read('public/index.html');
  const en=read('public/en/index.html');
  const app=read('public/assets/app-base.js');
  const calc=calculatorJs();

  assert.match(admin,/from\('pricing_config'\)\.upsert\(payload,\{onConflict:'key'\}\)/);
  assert.match(app,/from\('pricing_config'\)\.select\('value'\)\.eq\('key','promotion_settings'\)/);
  assert.match(app,/onReturn.*loadSite/);
  assert.match(app,/data-promo-percent/);
  assert.match(calc,/onReturn.*loadRemote/);
  assert.match(calc,/applyPricingRow/);
  assert.match(calc,/first_month_discount_pct:20/);

  assert.match(home,/data-promo-percent/);
  assert.match(en,/data-promo-percent/);
  assert.doesNotMatch(home,/25% Rabatt|<strong>25%<\/strong>/);
  assert.doesNotMatch(en,/25% discount|<strong>25%<\/strong>/);
});

test('active pricing fallbacks use the current 20 percent promotion',()=>{
  const app=read('public/assets/app-base.js');
  const pricing=read('public/assets/pricing.js');
  const calc=calculatorJs();
  assert.match(app,/20% Neukundenrabatt im ersten Monat/);
  assert.match(pricing,/first_month_discount_pct:20/);
  assert.match(calc,/first_month_discount_pct:20/);
});


test('Calculator numeric inputs default to zero',()=>{
  const html=read('public/calculator/index.html');
  assert.match(html,/id="areaSqm"[^>]*value="0"/);
  assert.match(html,/id="windowSqm"[^>]*value="0"/);
  assert.doesNotMatch(html,/id="areaSqm"[^>]*value="80"/);
  assert.doesNotMatch(html,/id="windowSqm"[^>]*value="10"/);
});


test('current HWK Betriebsnummer is used in public legal and generated documents',()=>{
  const app=calculatorJs();
  const footer=read('public/assets/shared-site-header.js');
  const legal=read('public/impressum/index.html');
  for(const src of [app,footer,legal])assert.match(src,/4323852/);
  assert.doesNotMatch(app,/69471447/);
});

test('PostHog and Firecrawl workflows are available to FrankiFlow agents',()=>{
  const index=read('.agents/SKILL-INDEX.md');
  const posthog=read('.agents/skills/posthog-analytics/SKILL.md');
  const firecrawl=read('.agents/skills/firecrawl-research/SKILL.md');
  assert.match(index,/posthog-analytics/);
  assert.match(index,/firecrawl-research/);
  assert.match(posthog,/enquiry_submitted/);
  assert.match(firecrawl,/\/calculator\//);
});


test('PostHog runtime is privacy-minimized and non-authoritative',()=>{
  const analytics=read('public/assets/posthog.js');
  const netlify=read('netlify.toml');
  const privacy=read('public/datenschutz/index.html');
  assert.match(analytics,/\/api\/analytics/);
  assert.doesNotMatch(analytics,/supabase/);
  assert.match(analytics,/crypto\.randomUUID\(\)/);
  assert.match(analytics,/customEvents=new Map/);
  assert.match(analytics,/event==='\$pageview'/);
  assert.match(analytics,/history\.pushState/);
  assert.doesNotMatch(analytics,/phc_[A-Za-z0-9]+/);
  assert.doesNotMatch(analytics,/localStorage|document\.cookie/);
  for(const forbidden of ['customer_name','customer_email','customer_phone','requestMessage','customerAddress']){
    assert.doesNotMatch(analytics,new RegExp(forbidden));
  }
  assert.doesNotMatch(netlify,/us\.i\.posthog\.com/);
  assert.match(privacy,/Nutzungsanalyse mit PostHog/);
  assert.match(privacy,/keine Analyse-Cookies/);
  assert.match(privacy,/serverseitig an PostHog/);
});

test('enquiry success requires the admin notification email',()=>{
  const enhanced=read('public/assets/contact-form.js');
  const calc=calculatorJs();
  for(const src of [enhanced,calc]){
    assert.match(src,/admin_enquiry/);
    assert.match(src,/adminFailed/);
    assert.match(src,/info@frankiflow\.de/);
  }
});

test('custom analytics events carry only allowlisted non-PII context',()=>{
  const analytics=read('public/assets/posthog.js');
  const enhanced=read('public/assets/contact-form.js');
  const calc=calculatorJs();
  for(const event of ['enquiry_submitted','estimate_pdf_downloaded','estimate_print_started','estimate_request_opened']){
    assert.match(analytics,new RegExp(event));
  }
  assert.match(enhanced,/enquiry_submitted/);
  assert.match(calc,/estimate_pdf_downloaded/);
  assert.match(calc,/estimate_print_started/);
  assert.match(calc,/estimate_request_opened/);
  assert.match(enhanced,/capture\('enquiry_submitted',\{source:'homepage',service_key:payload\.service_key,language:getLanguage\(\)\}\)/);
  assert.match(calc,/capture\('enquiry_submitted',\{source:'calculator',service_key:calc\.serviceKey,language:lang\}\)/);
  assert.doesNotMatch(analytics,/customer_email|customer_phone|customer_name|message|address/i);
});

test('every page loads all parts of a split stylesheet together and in order',()=>{
  for(const path of ['public/index.html','public/en/index.html','public/calculator/index.html']){
    const links=[...read(path).matchAll(/href="\/assets\/([\w-]+)\.css\?v=([\w-]+)"/g)].map(([,name,version])=>({name,version}));
    for(const [group,parts] of Object.entries(CSS_PARTS)){
      const start=links.findIndex(link=>link.name===parts[0]);
      const loaded=links.slice(start,start+parts.length);
      assert.deepEqual(loaded.map(link=>link.name),parts,`${path}: ${group}`);
      assert.equal(new Set(loaded.map(link=>link.version)).size,1,`${path}: ${group} versions`);
    }
  }
});
