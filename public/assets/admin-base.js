import { FRANKIFLOW_CONFIG } from './config.js';
import { db } from './pricing.js';
import { retryRead } from './retry-read.js';
import { isRetired } from './retired-services.js';
import { getLanguage, mountLanguageSwitch, tr } from './site-i18n-base.js';
import { applyText, confirmAction, isDirty, setDirty, toast } from './admin-ui.js';

const $=(s,p=document)=>p.querySelector(s), $$=(s,p=document)=>[...p.querySelectorAll(s)];
let session=null,siteSettings=null,photoCache=[],pricingRows=[],pricingConfig={},leadCache=[],checklistCache=[];
let activeChecklistKey='buero',leadFilter='all',openLead=null;
let signedIn;
/** Resolves once an admin is signed in. The other admin modules load their data then. */
export const ready=new Promise(resolve=>{signedIn=resolve});

const en=()=>getLanguage()==='en';
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const icon=name=>`<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const locale=()=>en()?'en-IE':'de-DE';
const money=(v,digits=2)=>new Intl.NumberFormat(locale(),{style:'currency',currency:'EUR',minimumFractionDigits:digits,maximumFractionDigits:digits}).format(Number(v)||0);
const dateFmt=(v,options={day:'2-digit',month:'2-digit',year:'numeric'})=>new Date(v).toLocaleDateString(en()?'en-GB':'de-DE',options);
const STATUS={new:['Neu','New'],contacted:['Kontaktiert','Contacted'],quoted:['Angebot gesendet','Quote sent'],won:['Gewonnen','Won'],lost:['Verloren','Lost'],archived:['Archiviert','Archived']};
const SERVICES={buero:['Büroreinigung','Office cleaning'],airbnb:['Ferienwohnung / Airbnb','Holiday rental / Airbnb'],treppenhaus:['Treppenhausreinigung','Stairwell cleaning'],grundreinigung:['Grund-/Endreinigung','Deep / end-of-tenancy cleaning'],objektbetreuung:['Objektbetreuung','Property care']};
const PHOTO_PLACES={general:['Startseite – Galerie','Homepage – gallery'],hero:['Startseite – großes Bild','Homepage – opening image'],office:['Büroreinigung','Office cleaning'],airbnb:['Airbnb / Ferienwohnung','Airbnb / holiday rental'],staircase:['Treppenhaus','Stairwell cleaning'],deep:['Grundreinigung','Deep cleaning'],property:['Objektbetreuung','Property care']};
const pick=(pair,fallback='')=>pair?pair[en()?1:0]:fallback;
const serviceName=key=>isRetired(key)?tr('Frühere Leistung','Former service'):pick(SERVICES[key],key);

function setupError(de,english=de){const n=$('#setupNotice');n.textContent=tr(de,english);n.classList.remove('hidden')}
function busy(button,on){if(!button)return;button.disabled=on;button.classList.toggle('busy',on)}
const stamp=()=>({updated_at:new Date().toISOString(),updated_by:session.user.id});

/* ---------- Sign-in ---------- */
async function verifyAdmin(user){const {data,error}=await retryRead(()=>db.from('pricing_admin_users').select('user_id,email,active,role').eq('user_id',user.id).eq('active',true).maybeSingle());return !error&&data?.role==='admin'}
function loginMessage(message=''){
  const n=$('#loginNotice');n.textContent=message;n.className=message?'notice error':'notice hidden';
  const card=$('#loginForm');card.classList.remove('shake');if(message){void card.offsetWidth;card.classList.add('shake')}
}
async function login(e){
  e.preventDefault();
  const button=$('#loginSubmit');if(button.disabled)return;
  loginMessage();busy(button,true);
  try{
    const {data,error}=await db.auth.signInWithPassword({email:$('#loginEmail').value.trim(),password:$('#loginPassword').value});
    if(error){
      loginMessage(/invalid|credential|password/i.test(error.message)?tr('E-Mail oder Passwort ist nicht richtig.','The email or password is not correct.'):tr('Anmeldung fehlgeschlagen: ','Sign-in failed: ')+error.message);
      $('#loginPassword').select();return;
    }
    if(!(await verifyAdmin(data.user))){
      await db.auth.signOut();
      loginMessage(tr('Dieses Konto ist nicht als FrankiFlow-Admin freigegeben.','This account is not authorised as a FrankiFlow admin.'));return;
    }
    session=data.session;$('#loginPassword').value='';showAdmin(data.user);await refreshAll();
  }catch(error){loginMessage(tr('Anmeldung fehlgeschlagen: ','Sign-in failed: ')+error.message)}
  finally{busy(button,false)}
}
function showAdmin(user){
  $('#adminEmail').textContent=user.email;
  $('#adminView').classList.remove('hidden');
  const view=$('#loginView');view.classList.add('leaving');view.inert=true;
  setTimeout(()=>view.classList.add('hidden'),matchMedia('(prefers-reduced-motion: reduce)').matches?0:750);
  openPanel(location.hash.slice(1)||'dashboard');
  renderWelcome();signedIn(session);
}
async function logout(){await db.auth.signOut();history.replaceState(null,'',location.pathname);location.reload()}

/* ---------- Navigation ---------- */
function openPanel(name){
  if(!$(`[data-panel-view="${CSS.escape(name)}"]`))name='dashboard';
  for(const button of $$('.admin-nav button')){
    const active=button.dataset.panel===name;button.classList.toggle('active',active);
    if(active){button.setAttribute('aria-current','page');$('#panelTitle').textContent=$('span',button).textContent}else button.removeAttribute('aria-current');
  }
  $$('.admin-panel').forEach(panel=>panel.classList.toggle('active',panel.dataset.panelView===name));
  if(location.hash.slice(1)!==name)history.replaceState(null,'','#'+name);
  toggleNav(false);scrollTo(0,0);
}
function toggleNav(open){
  const shell=$('#adminView');if(shell.classList.contains('nav-open')===open)return;
  shell.classList.toggle('nav-open',open);$('#navOpen').setAttribute('aria-expanded',String(open));
  if(open)$('.admin-nav .active').focus();else $('#navOpen').focus();
}
function bindNav(){
  $$('.admin-nav button').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.panel)));
  $$('[data-go]').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.go)));
  $('#navOpen').addEventListener('click',()=>toggleNav(true));
  $('#navScrim').addEventListener('click',()=>toggleNav(false));
  addEventListener('keydown',e=>{if(e.key==='Escape')toggleNav(false)});
  addEventListener('hashchange',()=>{if(session)openPanel(location.hash.slice(1))});
}

/* ---------- Dashboard ---------- */
function renderWelcome(){
  const hour=new Date().getHours(),fresh=leadCache.filter(x=>x.status==='new').length;
  $('#welcomeDate').textContent=dateFmt(Date.now(),{weekday:'long',day:'numeric',month:'long'});
  $('#welcomeTitle').textContent=hour<11?tr('Guten Morgen.','Good morning.'):hour<18?tr('Guten Tag.','Good afternoon.'):tr('Guten Abend.','Good evening.');
  $('#welcomeText').textContent=fresh?(fresh===1?tr('Eine neue Anfrage wartet auf Antwort.','One new enquiry is waiting for a reply.'):tr(`${fresh} neue Anfragen warten auf Antwort.`,`${fresh} new enquiries are waiting for a reply.`)):tr('Keine offenen neuen Anfragen.','No new enquiries waiting.');
}
function renderDashboard(){
  const count=status=>leadCache.filter(x=>x.status===status).length,open=leadCache.filter(x=>['new','contacted','quoted'].includes(x.status));
  $('#statLeads').textContent=count('new');
  $('#statOpen').textContent=count('contacted')+count('quoted');
  $('#statValue').textContent=money(open.reduce((sum,x)=>sum+(Number(x.estimated_monthly)||0),0),0);
  const badge=$('#navLeads');badge.textContent=count('new');badge.classList.toggle('hidden',!count('new'));
  $('#dashLeads').innerHTML=leadCache.slice(0,5).map(x=>`<button type="button" data-open-lead="${esc(x.id)}"><span class="who"><strong>${esc(x.customer_name)}</strong><small>${esc(serviceName(x.service_key))}</small></span><span class="when">${dateFmt(x.created_at,{day:'numeric',month:'short'})}</span>${statusPill(x.status)}</button>`).join('')||`<p class="empty">${tr('Noch keine Anfragen.','No enquiries yet.')}</p>`;
  $$('[data-open-lead]').forEach(b=>b.onclick=()=>{openLead=b.dataset.openLead;leadFilter='all';$('#leadSearch').value='';renderLeads();openPanel('leads');$('.lead.open')?.scrollIntoView({block:'center'})});
  // Weeks start on Monday; the last column is the current week.
  const monday=new Date();monday.setHours(0,0,0,0);monday.setDate(monday.getDate()-(monday.getDay()+6)%7);
  const weeks=Array.from({length:8},(_,i)=>{const from=new Date(monday);from.setDate(from.getDate()-7*(7-i));const to=new Date(from);to.setDate(to.getDate()+7);return {from,n:leadCache.filter(x=>{const d=new Date(x.created_at);return d>=from&&d<to}).length}});
  const top=Math.max(1,...weeks.map(w=>w.n));
  $('#dashWeeks').innerHTML=weeks.map(w=>{const day=dateFmt(w.from,{day:'numeric',month:'numeric'}),label=tr(`Woche ab ${day}: ${w.n} Anfragen`,`Week from ${day}: ${w.n} enquiries`);return `<div class="week" tabindex="0" role="img" aria-label="${esc(label)}" data-tip="${esc(label)}"><b>${w.n||''}</b><i style="--h:${w.n/top}"></i><small>${day}</small></div>`}).join('');
  const max=Math.max(1,...Object.keys(STATUS).map(count));
  $('#dashStatus').innerHTML=Object.keys(STATUS).map(key=>`<div><span>${esc(pick(STATUS[key]))}</span><i style="--w:${count(key)/max}"></i><b>${count(key)}</b></div>`).join('');
  $('#dashNote').textContent=leadCache.length>=100?tr('Berechnet aus den letzten 100 Anfragen.','Based on the latest 100 enquiries.'):'';
  renderWelcome();
}

/* ---------- Website texts ---------- */
const SITE_FIELDS=['hero_eyebrow','hero_title','hero_subtitle','offer_title','offer_text','service_area','primary_cta_label','secondary_cta_label','hero_eyebrow_en','hero_title_en','hero_subtitle_en','offer_title_en','offer_text_en','service_area_en','primary_cta_label_en','secondary_cta_label_en','email','phone','whatsapp_url','legal_owner','legal_street','legal_postcode_city'];
async function loadSite(){
  const {data,error}=await db.from('frankiflow_site_settings').select('*').eq('id',1).maybeSingle();
  if(error){setupError('Die Website-Texte konnten nicht geladen werden. Bitte laden Sie die Seite neu.','The website texts could not be loaded. Please reload the page.');return}
  siteSettings=data;
  if(isDirty('site'))return;
  const form=$('#siteForm');
  for(const key of SITE_FIELDS)if(form.elements[key])form.elements[key].value=data?.[key]??'';
  $('#heroTitleSize').value=data?.hero_title_size_px||64;
  $('#headerLogoSize').value=data?.header_logo_width_px??90;
  $('#headerHeightSize').value=data?.header_height_px??100;
  form.dispatchEvent(new Event('frankiflow:loaded'));
}
async function saveSite(e){
  e.preventDefault();
  // Saving a form that never loaded would overwrite the website with empty texts.
  if(!siteSettings){toast(tr('Die Texte sind noch nicht geladen. Bitte laden Sie die Seite neu.','The texts are not loaded yet. Please reload the page.'),true);return}
  const form=e.currentTarget,button=$('button[type=submit]',form),fd=new FormData(form),payload={};
  SITE_FIELDS.forEach(k=>payload[k]=fd.get(k)||'');
  Object.assign(payload,{hero_title_size_px:Number($('#heroTitleSize').value),header_logo_width_px:Number($('#headerLogoSize').value),header_height_px:Number($('#headerHeightSize').value)},stamp());
  busy(button,true);
  const {error}=await db.from('frankiflow_site_settings').update(payload).eq('id',1);
  busy(button,false);
  if(error){toast(tr('Fehler: ','Error: ')+error.message,true);return}
  siteSettings={...siteSettings,...payload};setDirty('site',false);toast(tr('Texte gespeichert','Texts saved'));
}

/* ---------- Photos ---------- */
function renderPhotoPlaces(){
  const select=$('#photoCategory'),selected=select.value||'general';
  select.innerHTML=Object.entries(PHOTO_PLACES).map(([key,pair])=>`<option value="${key}">${esc(pick(pair))}</option>`).join('');select.value=selected;
}
async function loadPhotos(){
  const {data,error}=await db.from('frankiflow_gallery').select('*').order('sort_order').order('created_at',{ascending:false});
  if(error){setupError('Die Fotos konnten nicht geladen werden. Bitte laden Sie die Seite neu.','The photos could not be loaded. Please reload the page.');return}
  photoCache=data||[];renderPhotos();
}
function renderPhotos(){
  $('#statPhotos').textContent=photoCache.filter(x=>x.active).length;
  $('#photoRows').innerHTML=photoCache.map(item=>{
    const {data:url}=db.storage.from(FRANKIFLOW_CONFIG.mediaBucket).getPublicUrl(item.storage_path),hero=siteSettings?.hero_image_path===item.storage_path;
    const place=item.category==='commercial'?tr('Gewerbe','Commercial'):pick(PHOTO_PLACES[item.category],tr('Nicht zugeordnet','Not assigned'));
    return `<article class="photo" data-path="${esc(item.storage_path)}"><img src="${esc(url.publicUrl)}" alt="${esc(item.alt_text||item.title||'')}" loading="lazy">${hero?`<span class="badge">${tr('Startbild','Opening image')}</span>`:''}<div><strong>${esc(item.title||tr('Ohne Titel','Untitled'))}</strong><small>${esc(place)}</small><div class="row">${hero?'':`<button class="btn ghost small" type="button" data-hero="${esc(item.id)}">${tr('Als Startbild','Use as opening image')}</button>`}<button class="btn ghost small danger-text" type="button" data-delete-photo="${esc(item.id)}">${tr('Löschen','Delete')}</button></div></div></article>`;
  }).join('')||`<p class="empty">${tr('Noch keine Fotos.','No photos yet.')}</p>`;
  $$('[data-delete-photo]').forEach(b=>b.onclick=()=>deletePhoto(b));$$('[data-hero]').forEach(b=>b.onclick=()=>setHero(b));
}
function previewPhoto(){
  const file=$('#photoFile').files[0],img=$('#photoPreview');
  if(img.src)URL.revokeObjectURL(img.src);
  img.hidden=!file;if(file)img.src=URL.createObjectURL(file);else img.removeAttribute('src');
  $('#photoDrop').classList.toggle('filled',!!file);
}
async function uploadPhoto(e){
  e.preventDefault();
  const form=e.currentTarget,f=$('#photoFile').files[0],notice=$('#photoNotice'),button=$('button[type=submit]',form);if(!f)return;
  const path=`gallery/${crypto.randomUUID()}-${f.name.toLowerCase().replace(/[^a-z0-9._-]+/g,'-')}`,bucket=db.storage.from(FRANKIFLOW_CONFIG.mediaBucket);
  const fail=message=>{notice.textContent='';toast(message,true)};
  notice.textContent=tr('Wird hochgeladen …','Uploading …');busy(button,true);
  try{
    const {error:upErr}=await bucket.upload(path,f,{cacheControl:'3600',upsert:false});
    if(upErr)return fail(tr('Hochladen fehlgeschlagen: ','Upload failed: ')+upErr.message);
    const {error}=await db.from('frankiflow_gallery').insert({title:$('#photoTitle').value,alt_text:$('#photoAlt').value,storage_path:path,category:$('#photoCategory').value,created_by:session.user.id});
    if(error){await bucket.remove([path]);return fail(tr('Fehler beim Speichern: ','Error while saving: ')+error.message)}
    if($('#useAsHero').checked){
      const {error:heroErr}=await db.from('frankiflow_site_settings').update({hero_image_path:path,...stamp()}).eq('id',1);
      if(heroErr)toast(tr('Das Startbild konnte nicht geändert werden: ','The opening image could not be changed: ')+heroErr.message,true);
    }
    form.reset();previewPhoto();notice.textContent='';toast(tr('Foto hochgeladen','Photo uploaded'));
    await loadSite();await loadPhotos();
  }finally{busy(button,false)}
}
async function deletePhoto(btn){
  if(!await confirmAction({title:tr('Foto löschen?','Delete this photo?'),text:tr('Das Foto verschwindet auch von der Website. Das lässt sich nicht rückgängig machen.','The photo also disappears from the website. This cannot be undone.'),action:tr('Löschen','Delete')}))return;
  const path=btn.closest('[data-path]').dataset.path;
  const {error}=await db.from('frankiflow_gallery').delete().eq('id',btn.dataset.deletePhoto);if(error)return toast(error.message,true);
  await db.storage.from(FRANKIFLOW_CONFIG.mediaBucket).remove([path]);
  if(siteSettings?.hero_image_path===path){await db.from('frankiflow_site_settings').update({hero_image_path:null}).eq('id',1);siteSettings.hero_image_path=null}
  toast(tr('Foto gelöscht','Photo deleted'));await loadPhotos();
}
async function setHero(btn){
  const path=btn.closest('[data-path]').dataset.path;
  const {error}=await db.from('frankiflow_site_settings').update({hero_image_path:path,...stamp()}).eq('id',1);
  if(error)return toast(error.message,true);
  if(siteSettings)siteSettings.hero_image_path=path;
  renderPhotos();toast(tr('Startbild geändert','Opening image changed'));
}

/* ---------- Prices ---------- */
async function loadPricing(){
  const {data,error}=await db.from('pricing_config').select('id,key,value,is_public').order('key');
  if(error){setupError('Die Preise konnten nicht geladen werden: '+error.message,'The prices could not be loaded: '+error.message);return}
  pricingRows=data||[];pricingConfig=Object.fromEntries(pricingRows.map(x=>[x.key,x.value]));
  if(!isDirty('pricing'))renderPricingForm();
}
const months=m=>`${m} ${Number(m)===1?tr('Monat','month'):tr('Monate','months')}`;
const percentFields=(list,attr,values)=>list.map(m=>`<label class="field"><span>${months(m)}</span><span class="unit"><input ${attr}="${m}" type="number" min="0" max="100" step="0.1" value="${Number(values?.[String(m)]||0)}"><em>%</em></span></label>`).join('');
function renderPricingForm(cfg=pricingConfig){
  const s=cfg.service_settings||{},set=(id,value)=>{$('#'+id).value=value},check=(id,value)=>{$('#'+id).checked=value};
  set('generalGradient',s.gradient_per_sqm??0);set('minimumCharge',s.minimum_cleaning_charge??0);
  $('#serviceAdminGrid').innerHTML=Object.entries(s.services||{}).filter(([key])=>!isRetired(key)).map(([key,v])=>`<div class="mini" data-service="${esc(key)}"><label class="switch"><input class="service-enabled" type="checkbox" ${v.enabled!==false?'checked':''}><i></i><strong>${esc(pick(SERVICES[key],v.label||key))}</strong></label><label class="field"><span>${tr('Bezeichnung','Name')}</span><input class="service-label" value="${esc(v.label||'')}"></label><label class="field"><span>${tr('Basispreis (1 Monat)','Base price (1 month)')}</span><span class="unit"><input class="service-base" type="number" step="0.01" min="0" value="${Number(v.base_1m||0)}"><em>€</em></span></label></div>`).join('');
  const c=cfg.contract_settings||{},w=cfg.window_settings||{},d=cfg.deep_cleaning_settings||{},e=cfg.equipment_settings||{},promo=cfg.promotion_settings||{},v=cfg.vat_settings||{},lengths=c.months||[1,3,6,9,12,24];
  $('#contractAdminGrid').innerHTML=percentFields(lengths,'data-contract',c.base_reduction_pct);
  check('windowEnabled',w.enabled!==false);set('windowBase',w.base??0);set('windowGradient',w.gradient_per_sqm??0);set('windowMinimum',w.minimum??0);
  $('#windowContractGrid').innerHTML=percentFields(lengths,'data-window-contract',w.contract_reduction_pct||c.base_reduction_pct);
  check('deepEnabled',d.enabled!==false);set('deepAdminLabel',d.label||'Grundreinigung');set('deepSurcharge',d.surcharge_pct??0);
  check('equipmentEnabled',e.enabled!==false);set('equipmentBase',e.base??0);set('equipmentGradient',e.gradient_per_sqm??0);
  check('promoEnabled',promo.enabled!==false);set('promoLabel',promo.label||'');set('promoPct',promo.first_month_discount_pct??0);
  check('vatEnabled',v.enabled!==false);set('vatPct',v.rate_pct??19);check('vatDefault',!!v.customer_pays_default);
}
function collectPricing(){
  const stored=pricingConfig.service_settings?.services||{},n=id=>Number($('#'+id).value)||0,on=id=>$('#'+id).checked;
  // Services that are no longer offered have no form fields; their stored values stay as they are.
  const services=Object.fromEntries(Object.entries(stored).filter(([key])=>isRetired(key)));
  $$('[data-service]').forEach(card=>{const key=card.dataset.service;services[key]={...stored[key],label:$('.service-label',card).value.trim(),base_1m:Number($('.service-base',card).value)||0,enabled:$('.service-enabled',card).checked}});
  const reductions={};$$('[data-contract]').forEach(x=>reductions[x.dataset.contract]=Number(x.value)||0);
  const windowReductions={};$$('[data-window-contract]').forEach(x=>windowReductions[x.dataset.windowContract]=Number(x.value)||0);
  return {
    service_settings:{...pricingConfig.service_settings,services,gradient_per_sqm:n('generalGradient'),minimum_cleaning_charge:n('minimumCharge')},
    contract_settings:{...pricingConfig.contract_settings,base_reduction_pct:reductions},
    frequency_settings:pricingConfig.frequency_settings,
    window_settings:{...pricingConfig.window_settings,enabled:on('windowEnabled'),base:n('windowBase'),gradient_per_sqm:n('windowGradient'),minimum:n('windowMinimum'),contract_reduction_pct:windowReductions},
    deep_cleaning_settings:{...pricingConfig.deep_cleaning_settings,enabled:on('deepEnabled'),label:$('#deepAdminLabel').value.trim()||'Grundreinigung',surcharge_pct:n('deepSurcharge')},
    equipment_settings:{...pricingConfig.equipment_settings,enabled:on('equipmentEnabled'),base:n('equipmentBase'),gradient_per_sqm:n('equipmentGradient')},
    promotion_settings:{...pricingConfig.promotion_settings,enabled:on('promoEnabled'),label:$('#promoLabel').value.trim(),first_month_discount_pct:n('promoPct')},
    vat_settings:{...pricingConfig.vat_settings,enabled:on('vatEnabled'),rate_pct:n('vatPct'),customer_pays_default:on('vatDefault')},
    meta_settings:pricingConfig.meta_settings||{brand:'FrankiFlow',version:1,currency:'EUR'}
  };
}
async function savePricing(e){
  e.preventDefault();
  if(!pricingRows.length){toast(tr('Die Preise sind noch nicht geladen. Bitte laden Sie die Seite neu.','The prices are not loaded yet. Please reload the page.'),true);return}
  const button=$('button[type=submit]',e.currentTarget);busy(button,true);
  try{
    const next=collectPricing();
    for(const [key,value] of Object.entries(next)){
      if(value===undefined)continue;
      const row=pricingRows.find(x=>x.key===key),payload={key,value,is_public:row?.is_public??true,...stamp()};
      const {data:saved,error}=await db.from('pricing_config').upsert(payload,{onConflict:'key'}).select('id,key,value,is_public').single();
      if(error)throw error;
      if(row)Object.assign(row,saved);else pricingRows.push(saved);
    }
    pricingConfig={...pricingConfig,...next};setDirty('pricing',false);
    toast(tr('Preise gespeichert. Der Preisrechner nutzt sie sofort.','Prices saved. The calculator uses them now.'));
  }catch(err){toast(tr('Fehler: ','Error: ')+err.message,true)}
  finally{busy(button,false)}
}

/* ---------- Checklists ---------- */
const checklistKeyOrder=['buero','airbnb','treppenhaus','deep','objektbetreuung','windows'];
const checklistServiceName=row=>en()?(row.label_en||row.label_de||row.service_key):(row.label_de||row.service_key);
function normalizeChecklistSections(value){return Array.isArray(value)?value.map(section=>({title_de:String(section?.title_de||''),title_en:String(section?.title_en||''),optional:!!section?.optional,items:Array.isArray(section?.items)?section.items.map(item=>({de:String(item?.de||''),en:String(item?.en||'')})):[]})):[]}
const fetchChecklists=()=>db.from('frankiflow_checklists').select('service_key,label_de,label_en,sections,updated_at').order('service_key');
async function loadChecklists(){
  if(isDirty('checklists'))return;
  const {data,error}=await fetchChecklists();
  if(error){setupError('Die Checklisten konnten nicht geladen werden: '+error.message,'The checklists could not be loaded: '+error.message);return}
  checklistCache=(data||[]).filter(row=>!isRetired(row.service_key)).map(row=>({...row,sections:normalizeChecklistSections(row.sections)})).sort((a,b)=>checklistKeyOrder.indexOf(a.service_key)-checklistKeyOrder.indexOf(b.service_key));
  if(!checklistCache.some(x=>x.service_key===activeChecklistKey))activeChecklistKey=checklistCache[0]?.service_key||'buero';
  renderChecklistAdmin();
}
function renderChecklistAdmin(){
  const tabs=$('#checklistServiceTabs'),editor=$('#checklistEditor');
  tabs.innerHTML=checklistCache.map(row=>`<button type="button" class="chip" aria-pressed="${row.service_key===activeChecklistKey}" data-checklist-service="${esc(row.service_key)}">${esc(checklistServiceName(row))}</button>`).join('');
  $$('[data-checklist-service]',tabs).forEach(btn=>btn.onclick=async()=>{
    if(btn.dataset.checklistService===activeChecklistKey)return;
    if(isDirty('checklists')){
      if(!await confirmAction({title:tr('Ohne Speichern wechseln?','Switch without saving?'),text:tr('Die Änderungen an dieser Checkliste gehen verloren.','The changes to this checklist will be lost.'),action:tr('Verwerfen','Discard')}))return;
      setDirty('checklists',false);await loadChecklists();
    }
    activeChecklistKey=btn.dataset.checklistService;renderChecklistAdmin();
  });
  const row=checklistCache.find(x=>x.service_key===activeChecklistKey);
  if(!row){editor.innerHTML=`<p class="empty">${tr('Keine Checkliste gefunden.','No checklist found.')}</p>`;return}
  editor.innerHTML=`
    <section class="card grid2">
      <label class="field"><span>${tr('Name auf Deutsch','Name in German')}</span><input id="checklistLabelDe" value="${esc(row.label_de||'')}"></label>
      <label class="field"><span>${tr('Name auf Englisch','Name in English')}</span><input id="checklistLabelEn" value="${esc(row.label_en||'')}"></label>
    </section>
    ${row.sections.map((section,si)=>`
    <section class="card check-section" data-section-index="${si}">
      <header class="card-head"><h3><span class="no">${String(si+1).padStart(2,'0')}</span> ${esc((en()?section.title_en:section.title_de)||tr('Bereich','Section'))}</h3><div class="row"><button type="button" class="icon-btn" data-section-up="${si}" ${si===0?'disabled':''} aria-label="${tr('Nach oben','Move up')}">↑</button><button type="button" class="icon-btn" data-section-down="${si}" ${si===row.sections.length-1?'disabled':''} aria-label="${tr('Nach unten','Move down')}">↓</button><button type="button" class="btn ghost small danger-text" data-section-remove="${si}">${tr('Löschen','Delete')}</button></div></header>
      <div class="grid2">
        <label class="field"><span>${tr('Titel DE','Title DE')}</span><input data-section-field="title_de" data-section="${si}" value="${esc(section.title_de)}"></label>
        <label class="field"><span>${tr('Titel EN','Title EN')}</span><input data-section-field="title_en" data-section="${si}" value="${esc(section.title_en)}"></label>
      </div>
      <label class="check"><input type="checkbox" data-section-optional="${si}" ${section.optional?'checked':''}><span>${tr('Nur nach Vereinbarung (optional)','Only when agreed (optional)')}</span></label>
      <div class="tasks"><div class="task head"><span>Deutsch</span><span>English</span><span></span></div>
        ${section.items.map((item,ii)=>`<div class="task"><input data-item-field="de" data-section="${si}" data-item="${ii}" value="${esc(item.de)}" aria-label="Deutsch"><input data-item-field="en" data-section="${si}" data-item="${ii}" value="${esc(item.en)}" aria-label="English"><button type="button" class="icon-btn" data-item-remove="${ii}" data-section="${si}" aria-label="${tr('Aufgabe entfernen','Remove task')}">${icon('close')}</button></div>`).join('')}</div>
      <button type="button" class="link" data-item-add="${si}">+ ${tr('Aufgabe hinzufügen','Add task')}</button>
    </section>`).join('')}`;
  const changed=()=>setDirty('checklists',true),rerender=()=>{changed();renderChecklistAdmin()};
  $('#checklistLabelDe').oninput=e=>{row.label_de=e.target.value;changed()};
  $('#checklistLabelEn').oninput=e=>{row.label_en=e.target.value;changed()};
  $$('[data-section-field]',editor).forEach(el=>el.oninput=()=>{row.sections[Number(el.dataset.section)][el.dataset.sectionField]=el.value;changed()});
  $$('[data-section-optional]',editor).forEach(el=>el.onchange=()=>{row.sections[Number(el.dataset.sectionOptional)].optional=el.checked;changed()});
  $$('[data-item-field]',editor).forEach(el=>el.oninput=()=>{row.sections[Number(el.dataset.section)].items[Number(el.dataset.item)][el.dataset.itemField]=el.value;changed()});
  $$('[data-item-add]',editor).forEach(btn=>btn.onclick=()=>{const si=Number(btn.dataset.itemAdd);row.sections[si].items.push({de:'',en:''});rerender();$(`[data-item-field=de][data-section="${si}"][data-item="${row.sections[si].items.length-1}"]`)?.focus()});
  $$('[data-item-remove]',editor).forEach(btn=>btn.onclick=()=>{row.sections[Number(btn.dataset.section)].items.splice(Number(btn.dataset.itemRemove),1);rerender()});
  $$('[data-section-remove]',editor).forEach(btn=>btn.onclick=async()=>{if(await confirmAction({title:tr('Bereich löschen?','Delete this section?'),text:tr('Der Bereich und seine Aufgaben werden entfernt, sobald Sie die Checkliste speichern.','The section and its tasks are removed when you save the checklist.'),action:tr('Löschen','Delete')})){row.sections.splice(Number(btn.dataset.sectionRemove),1);rerender()}});
  const move=(i,j)=>{[row.sections[i],row.sections[j]]=[row.sections[j],row.sections[i]];rerender()};
  $$('[data-section-up]',editor).forEach(btn=>btn.onclick=()=>move(Number(btn.dataset.sectionUp),Number(btn.dataset.sectionUp)-1));
  $$('[data-section-down]',editor).forEach(btn=>btn.onclick=()=>move(Number(btn.dataset.sectionDown),Number(btn.dataset.sectionDown)+1));
}
function addChecklistSection(){
  const row=checklistCache.find(x=>x.service_key===activeChecklistKey);if(!row)return;
  row.sections.push({title_de:'Neuer Bereich',title_en:'New section',optional:false,items:[{de:'Neue Aufgabe',en:'New task'}]});
  setDirty('checklists',true);renderChecklistAdmin();$('#checklistEditor').lastElementChild.scrollIntoView({behavior:'smooth',block:'center'});
}
async function saveChecklist(){
  const row=checklistCache.find(x=>x.service_key===activeChecklistKey),button=$('#saveChecklist');if(!row)return;
  if(row.sections.some(s=>!s.title_de.trim()||!s.title_en.trim()||s.items.some(i=>!i.de.trim()||!i.en.trim()))){toast(tr('Bitte alle Titel und Aufgaben auf Deutsch und Englisch ausfüllen.','Please fill in all titles and tasks in German and English.'),true);return}
  busy(button,true);
  const {error}=await db.from('frankiflow_checklists').update({label_de:row.label_de.trim(),label_en:row.label_en.trim(),sections:row.sections,...stamp()}).eq('service_key',row.service_key);
  busy(button,false);
  if(error){toast(tr('Fehler: ','Error: ')+error.message,true);return}
  setDirty('checklists',false);renderChecklistAdmin();toast(tr('Checkliste gespeichert','Checklist saved'));
}

/* ---------- Enquiries ---------- */
const statusPill=status=>`<span class="pill" data-status="${esc(status)}">${esc(pick(STATUS[status],status))}</span>`;
function frequencyName(key){
  const list=Object.values(pricingConfig.frequency_settings||{}).find(Array.isArray)||[],found=list.find(x=>x?.key===key);
  return found?(en()&&found.label_en||found.label||key):key;
}
function renderLeads(){
  const query=$('#leadSearch').value.trim().toLowerCase();
  const shown=leadCache.filter(x=>(leadFilter==='all'||x.status===leadFilter)&&(!query||[x.customer_name,x.company_name,x.customer_email,x.customer_phone,x.postcode].join(' ').toLowerCase().includes(query)));
  $('#leadFilter').innerHTML=[['all',[tr('Alle','All'),tr('Alle','All')]],...Object.entries(STATUS)].map(([key,pair])=>`<button type="button" class="chip" aria-pressed="${key===leadFilter}" data-lead-filter="${key}">${esc(pick(pair))} <b>${key==='all'?leadCache.length:leadCache.filter(x=>x.status===key).length}</b></button>`).join('');
  $$('[data-lead-filter]').forEach(b=>b.onclick=()=>{leadFilter=b.dataset.leadFilter;renderLeads();$(`[data-lead-filter="${leadFilter}"]`).focus()});
  const fact=(label,value)=>value?`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`:'';
  $('#leadRows').innerHTML=shown.map(x=>{
    const open=String(x.id)===openLead,id='lead-'+esc(x.id),extras=[x.deep_cleaning&&tr('Grundreinigung','Deep cleaning'),x.equipment_by_frankiflow&&tr('Ausstattung von FrankiFlow','Equipment by FrankiFlow'),Number(x.window_sqm)>0&&tr(`Fenster ${x.window_sqm} m²`,`Windows ${x.window_sqm} m²`)].filter(Boolean).join(', ');
    return `<article class="lead${open?' open':''}"><button class="lead-row" type="button" data-toggle-lead="${esc(x.id)}" aria-expanded="${open}" aria-controls="${id}"><span class="who"><strong>${esc(x.customer_name)}</strong><small>${esc(x.company_name||x.customer_email)}</small></span><span class="what">${esc(serviceName(x.service_key))}<small>${x.area_sqm?esc(x.area_sqm)+' m²':''}</small></span><span class="sum">${x.estimated_monthly?money(x.estimated_monthly):'—'}<small>${x.estimated_monthly?tr('pro Monat','per month'):''}</small></span><span class="when">${dateFmt(x.created_at)}</span>${statusPill(x.status)}</button>
    <div class="lead-body" id="${id}" ${open?'':'hidden'}><dl>${fact(tr('Häufigkeit','Frequency'),x.frequency_key&&frequencyName(x.frequency_key))}${fact(tr('Laufzeit','Contract'),x.contract_months&&months(x.contract_months))}${fact(tr('Extras','Extras'),extras)}${fact(tr('PLZ','Postcode'),x.postcode)}${fact(tr('E-Mail','Email'),x.customer_email)}${fact(tr('Telefon','Phone'),x.customer_phone)}</dl>${x.message?`<blockquote>${esc(x.message)}</blockquote>`:''}
      <div class="row"><a class="btn primary small" href="mailto:${esc(encodeURIComponent(x.customer_email).replace('%40','@'))}">${tr('E-Mail schreiben','Write an email')}</a>${x.customer_phone?`<a class="btn ghost small" href="tel:${esc(x.customer_phone.replace(/[^+\d]/g,''))}">${tr('Anrufen','Call')}</a>`:''}<label class="status-field"><span>Status</span><select data-lead-status="${esc(x.id)}">${Object.keys(STATUS).map(s=>`<option value="${s}" ${s===x.status?'selected':''}>${esc(pick(STATUS[s]))}</option>`).join('')}</select></label></div></div></article>`;
  }).join('')||`<p class="empty">${leadCache.length?tr('Keine passenden Anfragen.','No matching enquiries.'):tr('Noch keine Anfragen.','No enquiries yet.')}</p>`;
  $$('[data-toggle-lead]').forEach(b=>b.onclick=()=>{openLead=openLead===b.dataset.toggleLead?null:b.dataset.toggleLead;renderLeads();$(`[data-toggle-lead="${CSS.escape(b.dataset.toggleLead)}"]`)?.focus()});
  $$('[data-lead-status]').forEach(sel=>sel.onchange=async()=>{
    const {error}=await db.from('frankiflow_quote_requests').update({status:sel.value,updated_at:new Date().toISOString()}).eq('id',sel.dataset.leadStatus);
    if(error){toast(error.message,true);renderLeads()}else{toast(tr('Status geändert','Status changed'));await loadLeads()}
  });
}
async function loadLeads(){
  const {data,error}=await retryRead(()=>db.from('frankiflow_quote_requests').select('*').order('created_at',{ascending:false}).limit(100));
  // An empty list counts only if the admin's own record is still visible.
  if(error||(!data?.length&&!(await verifyAdmin(session.user)))){setupError('Anfragen konnten nicht geladen werden. Bitte laden Sie die Seite neu.','Enquiries could not be loaded. Please reload the page.');return}
  leadCache=data||[];renderLeads();renderDashboard();
}

/* ---------- Backup ---------- */
async function exportConfig(){
  // The backup holds what is saved, not what is being edited.
  const [checklists]=await Promise.all([fetchChecklists(),loadSite(),loadPricing()]);
  if(checklists.error||!siteSettings||!pricingRows.length){toast(tr('Die Sicherung konnte nicht erstellt werden.','The backup could not be created.'),true);return}
  const site_settings={...siteSettings};['id','updated_at','updated_by'].forEach(k=>delete site_settings[k]);
  const payload={format:'frankiflow-config-v3-checklists',exported_at:new Date().toISOString(),site_settings,pricing_config:Object.fromEntries(pricingRows.map(x=>[x.key,x.value])),checklists:checklists.data.filter(row=>!isRetired(row.service_key)).map(({service_key,label_de,label_en,sections})=>({service_key,label_de,label_en,sections}))};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  a.download=`frankiflow-config-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(a.href);
}
async function importConfig(){
  const n=$('#importNotice'),f=$('#importFile').files[0],button=$('#importBtn');
  const say=(text,isError)=>{n.textContent=text;n.className=isError?'notice error':'notice'};
  if(!f)return say(tr('Bitte eine JSON-Datei auswählen.','Please choose a JSON file.'),true);
  try{
    const cfg=JSON.parse(await f.text());
    if(!['frankiflow-config-v1','frankiflow-config-v2-bilingual','frankiflow-config-v3-checklists'].includes(cfg.format))throw new Error(tr('Unbekanntes Dateiformat','Unknown file format'));
    if(!await confirmAction({title:tr('Sicherung einspielen?','Restore this backup?'),text:tr('Die aktuellen Texte, Preise und Checklisten werden überschrieben.','The current texts, prices and checklists will be overwritten.'),action:tr('Einspielen','Restore')}))return;
    busy(button,true);
    if(cfg.site_settings){
      const payload={};[...SITE_FIELDS,'hero_image_path'].forEach(k=>{if(k in cfg.site_settings)payload[k]=cfg.site_settings[k]});
      const {error}=await db.from('frankiflow_site_settings').update({...payload,...stamp()}).eq('id',1);if(error)throw error;
    }
    for(const [key,value] of Object.entries(cfg.pricing_config||{})){const {error}=await db.from('pricing_config').update({value,...stamp()}).eq('key',key);if(error)throw error}
    for(const row of Array.isArray(cfg.checklists)?cfg.checklists:[]){
      if(!checklistKeyOrder.includes(row.service_key))continue;
      const {error}=await db.from('frankiflow_checklists').update({label_de:row.label_de||row.service_key,label_en:row.label_en||row.label_de||row.service_key,sections:normalizeChecklistSections(row.sections),...stamp()}).eq('service_key',row.service_key);if(error)throw error;
    }
    say(tr('Sicherung eingespielt.','Backup restored.'));
    ['site','pricing','checklists'].forEach(area=>setDirty(area,false));await refreshAll();
  }catch(e){say(tr('Einspielen fehlgeschlagen: ','Restore failed: ')+e.message,true)}
  finally{busy(button,false)}
}
async function refreshAll(){
  $('#setupNotice').classList.add('hidden');
  await loadSite();
  await Promise.allSettled([loadPhotos(),loadPricing(),loadChecklists(),loadLeads()]);
  if(leadCache.length)renderLeads();
}

/* ---------- Start ---------- */
mountLanguageSwitch($('#loginLang'));mountLanguageSwitch($('#topActions'),{prepend:true});
applyText();renderPhotoPlaces();bindNav();
window.addEventListener('frankiflow:language',()=>{
  applyText();renderPhotoPlaces();
  $('#panelTitle').textContent=$('.admin-nav .active span').textContent;
  if(!session)return;
  if(pricingRows.length)renderPricingForm(isDirty('pricing')?{...pricingConfig,...collectPricing()}:pricingConfig);
  renderChecklistAdmin();renderPhotos();renderLeads();renderDashboard();
});
for(const [area,selector] of [['site','#siteForm'],['pricing','#pricingConfigForm']]){
  $(selector).dataset.dirtyArea=area;
  $(selector).addEventListener('input',()=>setDirty(area,true));
}
$('[data-panel-view=checklists]').dataset.dirtyArea='checklists';
$('#loginForm').addEventListener('submit',login);$('#logoutBtn').addEventListener('click',logout);
$('#siteForm').addEventListener('submit',saveSite);$('#pricingConfigForm').addEventListener('submit',savePricing);
$('#photoForm').addEventListener('submit',uploadPhoto);$('#photoFile').addEventListener('change',previewPhoto);
$('#photoCategory').addEventListener('change',e=>{$('#useAsHero').checked=e.target.value==='hero'});
const drop=$('#photoDrop');
for(const type of ['dragover','dragleave','drop'])drop.addEventListener(type,e=>{
  e.preventDefault();drop.classList.toggle('over',type==='dragover');
  if(type==='drop'&&e.dataTransfer.files.length){$('#photoFile').files=e.dataTransfer.files;previewPhoto()}
});
$('#leadSearch').addEventListener('input',renderLeads);
$('#addChecklistSection').addEventListener('click',addChecklistSection);$('#saveChecklist').addEventListener('click',saveChecklist);
$('#exportBtn').addEventListener('click',exportConfig);$('#importBtn').addEventListener('click',importConfig);

let initial=null;
try{const {data}=await db.auth.getSession();if(data?.session&&await verifyAdmin(data.session.user))initial=data.session}
catch(error){console.error(error)}
$('#loginView').classList.remove('checking');
if(initial){session=initial;showAdmin(initial.user);await refreshAll()}
