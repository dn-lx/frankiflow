// Main controller of /calculator/: form, live prices, checklist, enquiry dialog and admin invoice.
import { onReturn } from './on-return.js';
import { publicSelect, publicInsert } from './public-rest.js';
import { FRANKIFLOW_CONFIG } from './config.js';
import { applyChecklistRows } from './checklists.js';
import { calculatePricing } from './calculator-engine.js';
import { SERVICE_EN, SERVICE_HINTS, FREQ_EN } from './calculator-text.js';
import { $, $$, lang, setLang, calc, setCalc, t, money, escapeHtml, checklistText, checklistGroups, localizedServiceLabel, summaryRows } from './calculator-shared.js';
import { checklistSectionHtml, printDoc } from './calculator-print.js';
import { downloadQuotePdf } from './calculator-pdf.js';

const clone=v=>JSON.parse(JSON.stringify(v));
const round2=v=>Math.round((Number(v||0)+Number.EPSILON)*100)/100;

const FALLBACK={
  contract_settings:{months:[1,3,6,9,12,24],base_reduction_pct:{1:0,3:2,6:4,9:6,12:8,24:10}},
  deep_cleaning_settings:{label:'Grundreinigung',enabled:true,surcharge_pct:30},
  equipment_settings:{base:5,enabled:true,gradient_per_sqm:.01},
  frequency_settings:{options:[
    {key:'once',label:'Einmalig',visits_per_month:1},{key:'monthly',label:'1× pro Monat',visits_per_month:1},
    {key:'biweekly',label:'Alle 2 Wochen',visits_per_month:2},{key:'weekly1',label:'1× pro Woche',visits_per_month:4},
    {key:'weekly2',label:'2× pro Woche',visits_per_month:8},{key:'weekly3',label:'3× pro Woche',visits_per_month:12},
    {key:'weekly4',label:'4× pro Woche',visits_per_month:16},{key:'weekly5',label:'5× pro Woche',visits_per_month:20}
  ]},
  promotion_settings:{label:'20% Neukundenrabatt im ersten Monat',enabled:true,first_month_discount_pct:20},
  service_settings:{services:{
    buero:{label:'Büroreinigung',base_1m:24,enabled:true},
    airbnb:{label:'Ferienwohnung / Airbnb',base_1m:26,enabled:true},
    wohnung:{label:'Wohnungsreinigung',base_1m:30,enabled:true},
    treppenhaus:{label:'Treppenhausreinigung',base_1m:24,enabled:true}
  },gradient_per_sqm:.2304,minimum_cleaning_charge:30},
  vat_settings:{label:'MwSt. zum Rechnungsbetrag hinzufügen',enabled:true,rate_pct:19,customer_pays_default:false},
  window_settings:{base:5,enabled:true,minimum:35,gradient_per_sqm:3,contract_reduction_pct:{1:0,3:2,6:4,9:6,12:8,24:10}}
};

let cfg=clone(FALLBACK);
let isAdmin=false;

// The database client comes from a CDN. Only admin mode needs it, so a visitor's page never waits for it.
const adminClient=async()=>(await import('./backend.js')).supabase;
const readRows=(table,query)=>publicSelect(table,query).then(r=>r.ok?r.json():[]);
const sendMail=body=>fetch('/.netlify/functions/frankiflow-email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(r=>{if(!r.ok)throw new Error(`Email request failed (${r.status})`)});

function currentServiceKey(){return $('input[name="serviceKey"]:checked')?.value||'buero'}
function frequencies(){const opts=cfg.frequency_settings?.options;return Array.isArray(opts)&&opts.length?opts:FALLBACK.frequency_settings.options}
function contractMonths(){const m=cfg.contract_settings?.months;return Array.isArray(m)&&m.length?m:FALLBACK.contract_settings.months}

function renderServices(){
  const host=$('#serviceOptions');if(!host)return;
  const previous=currentServiceKey();
  const entries=Object.entries(cfg.service_settings?.services||{}).filter(([,v])=>v?.enabled!==false);
  if(cfg.window_settings?.enabled!==false)entries.push(['fenster',{label:'Fensterreinigung',enabled:true}]);
  const selected=entries.some(([k])=>k===previous)?previous:(entries[0]?.[0]||'buero');
  host.innerHTML=entries.map(([key,v],i)=>`<label class="service-choice ${key==='fenster'?'service-window-choice ':''}${key===selected?'active':''}"><input type="radio" name="serviceKey" value="${key}" ${key===selected?'checked':''}><span class="choice-icon">${String(i+1).padStart(2,'0')}</span><span><strong>${escapeHtml(lang==='en'?(SERVICE_EN[key]||v.label):v.label)}</strong><small>${escapeHtml(SERVICE_HINTS[lang][key]||'')}</small></span></label>`).join('');
}

function renderSelects(){
  const f=$('#frequency'),c=$('#contractMonths'),n=$('#newCustomer');
  if(f){const prev=f.value||'weekly1';const opts=frequencies();f.innerHTML=opts.map(o=>`<option value="${escapeHtml(o.key)}">${escapeHtml(lang==='en'?(FREQ_EN[o.key]||o.label):o.label)}</option>`).join('');f.value=opts.some(o=>o.key===prev)?prev:(opts.find(o=>o.key==='weekly1')?.key||opts[0]?.key||'');}
  if(c){const prev=c.value||'1';const ms=contractMonths();c.innerHTML=ms.map(m=>`<option value="${m}">${m} ${Number(m)===1?t('month'):t('months')}</option>`).join('');c.value=ms.map(String).includes(String(prev))?String(prev):String(ms[0]||1);}
  if(n){const prev=n.value||'yes';n.innerHTML=lang==='de'?'<option value="yes">Ja</option><option value="no">Nein</option>':'<option value="yes">Yes</option><option value="no">No</option>';n.value=prev==='no'?'no':'yes';}
}

function applyLanguage(){
  document.documentElement.lang=lang;localStorage.setItem('frankiflow-lang',lang);localStorage.setItem('ff-price-lang',lang);
  $$('.language-switch [data-lang]').forEach(b=>b.classList.toggle('active',b.dataset.lang===lang));
  $$('[data-i18n]').forEach(el=>{const value=t(el.dataset.i18n);if(String(value).includes('<em>'))el.innerHTML=value;else el.textContent=value});
  document.title=lang==='de'?'FrankiFlow Preisrechner | Reinigung in Frankfurt & Nürnberg':'FrankiFlow Calculator | Cleaning in Frankfurt & Nuremberg';
  const meta=document.querySelector('meta[name="description"]');if(meta)meta.content=lang==='de'?'Berechnen Sie Ihren unverbindlichen Richtpreis für Büro-, Wohnungs-, Airbnb-, Treppenhaus- oder Fensterreinigung bei FrankiFlow.':'Calculate a non-binding estimate for office, home, Airbnb, stairwell or window cleaning with FrankiFlow.';
  const placeholders=lang==='de'?{customerName:'Max Mustermann',customerCompany:'optional',customerEmail:'name@beispiel.de',customerPhone:'+49 …',customerAddress:'Straße, PLZ, Ort'}:{customerName:'John Smith',customerCompany:'optional',customerEmail:'name@example.com',customerPhone:'+49 …',customerAddress:'Street, postcode, city'};
  Object.entries(placeholders).forEach(([id,v])=>{const el=$('#'+id);if(el)el.placeholder=v});
  renderServices();renderSelects();updateDynamicLabels();syncRequestDialogLanguage();syncMobilePriceBarLanguage();recalculate();updateChecklistUi();
}

function syncMobilePriceBarLanguage(){
  const bar=$('#mobilePriceBar');if(!bar)return;
  const en=lang==='en';
  if($('#mobilePriceLabel'))$('#mobilePriceLabel').textContent=en?'LIVE ESTIMATE':'LIVE-RICHTPREIS';
  if($('#mobileVisitLabel'))$('#mobileVisitLabel').textContent=en?'Visit':'Termin';
  if($('#mobileMonthLabel'))$('#mobileMonthLabel').textContent=en?'Month':'Monat';
  bar.setAttribute('aria-label',en?'Open the full price summary':'Vollständige Preisübersicht öffnen');
}

function updateDynamicLabels(){
  if($('#deepLabel'))$('#deepLabel').textContent=lang==='en'?t('deep'):(cfg.deep_cleaning_settings?.label||'Grundreinigung');
  if($('#deepHint'))$('#deepHint').textContent=lang==='de'?'Intensivere Reinigung des gesamten Bereichs.':'Intensive cleaning of the full area.';
  if($('#vatHint'))$('#vatHint').textContent=`${Number(cfg.vat_settings?.rate_pct||19)}% ${lang==='de'?'MwSt.':'VAT'}`;
  $('#vatWrap')?.classList.toggle('hidden',cfg.vat_settings?.enabled===false);
  $('#windowWrap')?.classList.toggle('hidden',cfg.window_settings?.enabled===false||currentServiceKey()==='fenster');
  const promo=cfg.promotion_settings||{};if($('#promoHint'))$('#promoHint').textContent=promo.enabled?`${Number(promo.first_month_discount_pct||0)}% ${lang==='de'?'Rabatt im ersten Monat':'discount in first month'}`:(lang==='de'?'Kein Neukundenrabatt aktiv':'No new-customer discount active');
}

function updateServiceMode(){
  const windowOnly=currentServiceKey()==='fenster';
  $('#areaFieldWrap')?.classList.toggle('hidden',windowOnly);
  $('#deepWrap')?.classList.toggle('hidden',windowOnly||cfg.deep_cleaning_settings?.enabled===false);
  $('#equipmentWrap')?.classList.toggle('hidden',windowOnly||cfg.equipment_settings?.enabled===false);
  $('#windowWrap')?.classList.toggle('hidden',windowOnly||cfg.window_settings?.enabled===false);
  if(windowOnly){if($('#deepCleaning'))$('#deepCleaning').checked=false;if($('#equipment'))$('#equipment').checked=false;}
  const selected=windowOnly||!!$('#windowCleaning')?.checked;
  const area=$('#windowAreaWrap'),primary=$('#windowPrimarySlot'),extra=$('#windowExtraSlot');
  if(area&&primary&&extra){const target=windowOnly?primary:extra;if(area.parentElement!==target)target.append(area);primary.classList.toggle('hidden',!windowOnly);area.classList.toggle('hidden',!selected);}
  $$('.service-choice').forEach(label=>label.classList.toggle('active',!!label.querySelector('input')?.checked));
}

function formState(){
  const opts=frequencies();const freq=opts.find(o=>o.key===$('#frequency')?.value)||opts[0];
  const serviceKey=currentServiceKey(),windowOnly=serviceKey==='fenster';
  return {serviceKey,windowOnly,area:windowOnly?0:Math.max(0,Number($('#areaSqm')?.value)||0),freq,months:Math.max(1,Number($('#contractMonths')?.value)||1),newCustomer:($('#newCustomer')?.value||'yes')==='yes',deep:!windowOnly&&!!$('#deepCleaning')?.checked,equipment:!windowOnly&&!!$('#equipment')?.checked,vat:!!$('#includeVat')?.checked,windows:windowOnly||!!$('#windowCleaning')?.checked,windowArea:Math.max(0,Number($('#windowSqm')?.value)||0)};
}

function renderSummary(result){
  setCalc({...result,serviceLabel:localizedServiceLabel(result)});
  $('#visitPrice').textContent=money(result.visitTotal);$('#monthlyPrice').textContent=money(result.monthly);$('#firstMonthPrice').textContent=money(result.firstMonth);if($('#mobileVisitPrice'))$('#mobileVisitPrice').textContent=money(result.visitTotal);if($('#mobileMonthPrice'))$('#mobileMonthPrice').textContent=money(result.monthly);
  $('#vatStatus').textContent=result.vatRate?t('vatIncluded'):t('vatNotIncluded');$('#promotionBox')?.classList.toggle('hidden',!result.promoPct);$('#discountLabel').textContent=`${result.promoPct}% ${t('discount')}`;
  if($('#contractSaving'))$('#contractSaving').textContent=result.reductionPct?`${result.reductionPct}% ${lang==='de'?'Vorteil auf den Basisanteil':'saving on the base component'}`:'';
  $('#breakdownRows').innerHTML=summaryRows(result).map(([a,b])=>`<div class="breakdown-row"><span>${escapeHtml(a)}</span><b>${escapeHtml(b)}</b></div>`).join('');
  renderChecklistPreview();
  document.dispatchEvent(new CustomEvent('frankiflow:calculator-updated',{detail:calc}));
}

function recalculate(){
  try{updateServiceMode();renderSummary(calculatePricing(cfg,formState()));}
  catch(error){console.error('FrankiFlow calculator error',error);$('#breakdownRows').innerHTML=`<div class="breakdown-row"><span>${lang==='de'?'Berechnung konnte nicht aktualisiert werden.':'Calculation could not be updated.'}</span></div>`;}
}

function renderChecklistPreview(){
  const preview=$('#checklistPreview');if(!preview||!calc)return;const u=checklistText(),groups=checklistGroups();
  const selected=[calc.serviceLabel,calc.deep?u.deep:'',calc.windows&&!calc.windowOnly?u.windows:''].filter(Boolean).join(' · ');
  preview.innerHTML=groups.length?`<div class="checklist-preview-head"><div><span>${escapeHtml(u.selected)}</span><strong>${escapeHtml(selected)}</strong></div></div>${groups.map(g=>`<div class="checklist-screen-group"><h3>${escapeHtml(g.label)}</h3>${g.sections.map(s=>checklistSectionHtml(s,true)).join('')}</div>`).join('')}<p class="checklist-scope-note">${escapeHtml(u.note)}</p>`:`<p class="checklist-scope-note">${lang==='de'?'Für diese Auswahl ist derzeit keine Checkliste verfügbar.':'No checklist is currently available for this selection.'}</p>`;
}

function updateChecklistUi(){
  const u=checklistText();if($('#checklistTitle'))$('#checklistTitle').textContent=u.title;if($('#checklistHint'))$('#checklistHint').textContent=u.hint;if($('#includeChecklistLabel'))$('#includeChecklistLabel').textContent=u.include;if($('#includeChecklistHint'))$('#includeChecklistHint').textContent=u.includeHint;
  const preview=$('#checklistPreview'),button=$('#viewChecklist');if(button)button.textContent=preview&&!preview.classList.contains('hidden')?u.hide:u.view;renderChecklistPreview();
}

function toggleChecklist(){const preview=$('#checklistPreview');if(!preview)return;preview.classList.toggle('hidden');updateChecklistUi();if(!preview.classList.contains('hidden'))preview.scrollIntoView({behavior:'smooth',block:'nearest'});}

function quoteSnapshot(){return{service_label:calc?.serviceLabel||'',frequency_label:$('#frequency option:checked')?.textContent||'',area_label:calc?.windowOnly?(lang==='de'?'Glasfläche':'Glass area'):(lang==='de'?'Reinigungsfläche':'Floor area'),area_sqm:calc?.windowOnly?Number(calc?.windowArea||0):Number(calc?.area||0),visit_price:calc?money(calc.visitTotal):'',monthly_price:calc?money(calc.monthly):'',first_month_price:calc?money(calc.firstMonth):'',breakdown:$('#breakdownRows')?.innerText||'',address:$('#customerAddress')?.value?.trim()||''};}

function syncRequestDialogLanguage(){const en=lang==='en';if($('#requestDialogTitle'))$('#requestDialogTitle').textContent=en?'Request site visit & final quotation':'Besichtigung & genaues Angebot anfragen';if($('#requestDialogIntro'))$('#requestDialogIntro').textContent=en?'Send your current estimate and contact details to FrankiFlow. We will arrange an on-site visit and prepare the final quotation after the property has been checked and measured.':'Senden Sie Ihre aktuelle Kostenschätzung und Kontaktdaten an FrankiFlow. Wir stimmen anschließend einen Vor-Ort-Termin ab und erstellen das genaue Angebot nach Prüfung und Vermessung des Objekts.';if($('#requestEmailLabel'))$('#requestEmailLabel').textContent=en?'Email':'E-Mail';if($('#requestPhoneLabel'))$('#requestPhoneLabel').textContent=en?'Phone':'Telefon';if($('#requestMessageLabel'))$('#requestMessageLabel').textContent=en?'Message / notes':'Nachricht / Hinweise';if($('#requestPrivacyText'))$('#requestPrivacyText').textContent=en?'I agree that my details may be processed to handle this quotation enquiry.':'Ich stimme der Verarbeitung meiner Angaben zur Bearbeitung dieser Angebotsanfrage zu.';if($('#submitServiceRequest'))$('#submitServiceRequest').textContent=en?'Request site visit':'Besichtigung anfragen';if($('#cancelRequestDialog'))$('#cancelRequestDialog').textContent=en?'Cancel':'Abbrechen';}

function openServiceRequest(){if(!calc)return;window.frankiflowAnalytics?.capture('estimate_request_opened',{service_key:calc.serviceKey,language:lang});syncRequestDialogLanguage();$('#requestName').value=$('#customerName')?.value.trim()||'';$('#requestEmail').value=$('#customerEmail')?.value.trim()||'';$('#requestPhone').value=$('#customerPhone')?.value.trim()||'';$('#requestQuoteSummary').innerHTML=`<strong>${escapeHtml(calc.serviceLabel)}</strong><span>${money(calc.visitTotal)} / ${lang==='de'?'Termin':'visit'}</span><span>${money(calc.monthly)} / ${lang==='de'?'Monat':'month'}</span>${calc.promoPct?`<b>${lang==='de'?'1. Monat':'1st month'}: ${money(calc.firstMonth)}</b>`:''}`;$('#requestPrivacy').checked=false;$('#requestNotice').textContent='';$('#requestNotice').className='request-notice hidden';const modal=$('#quoteRequestModal');modal.classList.remove('hidden');modal.setAttribute('aria-hidden','false');$('#requestName').focus();}
function closeServiceRequest(){const modal=$('#quoteRequestModal');modal?.classList.add('hidden');modal?.setAttribute('aria-hidden','true');}

async function submitServiceRequest(){
  if(!calc)return;const name=$('#requestName').value.trim(),email=$('#requestEmail').value.trim().toLowerCase(),phone=$('#requestPhone').value.trim(),notice=$('#requestNotice');
  if(!name||!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){notice.textContent=lang==='de'?'Bitte geben Sie Name und eine gültige E-Mail-Adresse ein.':'Please enter your name and a valid email address.';notice.className='request-notice error';return;}
  if(!$('#requestPrivacy').checked){notice.textContent=lang==='de'?'Bitte stimmen Sie der Datenverarbeitung zu.':'Please accept the data-processing consent.';notice.className='request-notice error';return;}
  const button=$('#submitServiceRequest'),old=button.textContent;button.disabled=true;button.textContent=lang==='de'?'Wird gesendet …':'Sending …';
  const mailto=`<a href="mailto:${FRANKIFLOW_CONFIG.defaultEmail}">${FRANKIFLOW_CONFIG.defaultEmail}</a>`;
  const fail=(de,en)=>{notice.innerHTML=lang==='de'?`${de} ${mailto}.`:`${en} ${mailto}.`;notice.className='request-notice error';};
  try{
    const payload={service_key:calc.serviceKey,frequency_key:calc.freq?.key||$('#frequency').value,area_sqm:calc.area||null,contract_months:calc.months||null,window_sqm:calc.windowArea||0,equipment_by_frankiflow:!!calc.equipment,deep_cleaning:!!calc.deep,estimated_monthly:round2(calc.monthly),customer_name:name,customer_email:email,customer_phone:phone,postcode:'',company_name:$('#customerCompany')?.value.trim()||'',message:$('#requestMessage')?.value.trim()||'',privacy_accepted:true,status:'new'};
    const id=crypto.randomUUID();
    const saved=await publicInsert('frankiflow_quote_requests',{id,...payload}).then(response=>response.ok,()=>false);
    if(!saved){fail('Senden fehlgeschlagen. Schreiben Sie uns bitte direkt an','Could not send. Please email us directly at');return;}
    const common={quote_request_id:id,customer_email:email,language:lang};
    const [admin,customer]=await Promise.allSettled([sendMail({event_type:'admin_enquiry',...common,attach_quote:true,quote_snapshot:quoteSnapshot()}),sendMail({event_type:'enquiry_received',...common})]);
    const adminFailed=admin.status==='rejected';
    if(adminFailed){console.error('Quotation admin email failed',admin.reason);fail('Anfrage gespeichert, aber die E-Mail an FrankiFlow ist fehlgeschlagen. Bitte schreiben Sie uns zusätzlich an','Enquiry saved, but the email to FrankiFlow failed. Please also email');return;}
    window.frankiflowAnalytics?.capture('enquiry_submitted',{source:'calculator',service_key:calc.serviceKey,language:lang});notice.textContent=lang==='de'?'Gesendet. FrankiFlow hat Ihre Kostenschätzung und Kontaktdaten erhalten. Wir melden uns zur Abstimmung des Vor-Ort-Termins.':'Sent. FrankiFlow received your estimate and contact details. We will contact you to arrange the on-site visit.';notice.className='request-notice success';setTimeout(closeServiceRequest,1500);
    if(customer.status==='rejected')console.warn('Customer confirmation email failed',customer.reason);
  }catch(error){console.error('Quotation request failed',error);fail('Senden fehlgeschlagen. Schreiben Sie uns bitte direkt an','Could not send. Please email us directly at');}
  finally{button.disabled=false;button.textContent=old;}
}

async function callAdmin(name){const {data,error}=await (await adminClient()).rpc(name);if(error)throw error;return data;}
async function detectAdmin(){if(!new URLSearchParams(location.search).has('admin'))return;const supabase=await adminClient();const {data:{session}}=await supabase.auth.getSession();if(!session)return;const {data}=await supabase.from('pricing_admin_users').select('role,active').eq('user_id',session.user.id).eq('active',true).maybeSingle();if(data?.role==='admin'){isAdmin=true;$('#printInvoice')?.classList.remove('hidden');$('#serviceDateWrap')?.classList.remove('hidden');}}
async function createInvoice(){if(!isAdmin)return alert(lang==='de'?'Bitte im FrankiFlow Admin anmelden.':'Please sign in through FrankiFlow admin.');if(!$('#customerName').value.trim()||!$('#customerAddress').value.trim())return alert(lang==='de'?'Bitte Name und Adresse eintragen.':'Please enter customer name and address.');const button=$('#printInvoice'),old=button.textContent;button.disabled=true;try{const billing=await callAdmin('frankiflow_private_billing');const number=await callAdmin('reserve_invoice_number');await printDoc('invoice',billing,number);}catch(error){alert(error.message)}finally{button.disabled=false;button.textContent=old;}}

function refreshPricingUi(){
  renderServices();
  renderSelects();
  updateDynamicLabels();
  recalculate();
  updateChecklistUi();
}

function applyPricingRow(row){
  if(!row?.key||!row.value||typeof row.value!=='object'||row.is_public===false)return false;
  cfg={...cfg,[row.key]:row.value};
  if(row.key==='window_settings'&&!cfg.window_settings?.contract_reduction_pct){
    cfg.window_settings={...cfg.window_settings,contract_reduction_pct:{...(cfg.contract_settings?.base_reduction_pct||FALLBACK.window_settings.contract_reduction_pct)}};
  }
  return true;
}

async function loadRemote(){
  const pricingPromise=readRows('pricing_config','select=key,value&is_public=eq.true');
  const checklistPromise=readRows('frankiflow_checklists','select=service_key,label_de,label_en,sections');
  const [pricing,checklists]=await Promise.allSettled([pricingPromise,checklistPromise]);
  if(pricing.status==='fulfilled'&&pricing.value?.length){
    cfg=clone(FALLBACK);
    for(const row of pricing.value)applyPricingRow({...row,is_public:true});
  }
  if(checklists.status==='fulfilled'&&checklists.value?.length)applyChecklistRows(checklists.value);
  refreshPricingUi();
}

function bind(){
  if(window.__frankiflowCalculatorV3Bound)return;window.__frankiflowCalculatorV3Bound=true;
  $$('.language-switch [data-lang]').forEach(button=>button.addEventListener('click',()=>{setLang(button.dataset.lang);applyLanguage();}));
  $('#calculatorForm')?.addEventListener('input',event=>{if(event.target.matches('input,select,textarea'))recalculate();});
  $('#calculatorForm')?.addEventListener('change',event=>{if(event.target.matches('input[name="serviceKey"]')){if(event.target.value==='fenster'&&frequencies().some(o=>o.key==='once'))$('#frequency').value='once';}recalculate();});
  $('#viewChecklist')?.addEventListener('click',toggleChecklist);$('#includeChecklist')?.addEventListener('change',renderChecklistPreview);
  $('#printQuote')?.addEventListener('click',()=>{if(calc)window.frankiflowAnalytics?.capture('estimate_print_started',{service_key:calc.serviceKey,language:lang});printDoc('quote')});$('#downloadQuote')?.addEventListener('click',downloadQuotePdf);$('#printInvoice')?.addEventListener('click',createInvoice);
  $('#mobilePriceBar')?.addEventListener('click',()=>$('#resultCard')?.scrollIntoView({behavior:'smooth',block:'start'}));
  $('#requestService')?.addEventListener('click',openServiceRequest);$('#closeRequestDialog')?.addEventListener('click',closeServiceRequest);$('#cancelRequestDialog')?.addEventListener('click',closeServiceRequest);$('#submitServiceRequest')?.addEventListener('click',submitServiceRequest);$$('[data-close-request]').forEach(el=>el.addEventListener('click',closeServiceRequest));
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('#quoteRequestModal')?.classList.contains('hidden'))closeServiceRequest();});
}

cfg=clone(FALLBACK);renderServices();renderSelects();updateDynamicLabels();syncMobilePriceBarLanguage();applyLanguage();bind();await detectAdmin().catch(error=>console.warn('Admin mode unavailable',error));recalculate();updateChecklistUi();
onReturn(()=>{void loadRemote()});
void loadRemote();
