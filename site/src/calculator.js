// The Preisrechner and the small estimate on the home page. Prices come from the admin area; the engine is shared with the tests.
import { calculatePricing } from '/assets/calculator-engine.js';
import { SERVICE_EN, SERVICE_HINTS, FREQ_EN } from '/assets/calculator-text.js';
import { $, $$, lang, setLang, calc, setCalc, t, money, escapeHtml, checklistText, checklistGroups, localizedServiceLabel, summaryRows } from '/assets/calculator-shared.js';
import { checklistSectionHtml, printDoc } from '/assets/calculator-print.js';
import { downloadQuotePdf } from '/assets/calculator-pdf.js';
import { applyChecklistRows } from '/assets/checklists.js';
import { isRetired, withoutRetired } from '/assets/retired-services.js';
import { publicSelect } from '/assets/public-rest.js';
import { onReturn } from '/assets/on-return.js';

const clone=v=>JSON.parse(JSON.stringify(v));
// Shown until the live prices have loaded, and whenever the database cannot be reached.
const REDUCTION={1:0,3:2,6:4,9:6,12:8,24:10};
const FALLBACK={
 contract_settings:{months:[1,3,6,9,12,24],base_reduction_pct:REDUCTION},
 deep_cleaning_settings:{enabled:true,surcharge_pct:34},
 equipment_settings:{base:5,enabled:true,gradient_per_sqm:.01},
 frequency_settings:{options:[['once','Einmalig',1],['monthly','1× pro Monat',1],['biweekly','Alle 2 Wochen',2],['weekly1','1× pro Woche',4],['weekly2','2× pro Woche',8],['weekly3','3× pro Woche',12],['weekly4','4× pro Woche',16],['weekly5','5× pro Woche',20]].map(([key,label,visits_per_month])=>({key,label,visits_per_month}))},
 promotion_settings:{enabled:true,first_month_discount_pct:20},
 service_settings:{services:{buero:{label:'Büroreinigung',base_1m:20,enabled:true},airbnb:{label:'Ferienwohnung / Airbnb',base_1m:24,enabled:true},treppenhaus:{label:'Treppenhausreinigung',base_1m:20,enabled:true}},gradient_per_sqm:.2304,minimum_cleaning_charge:30},
 vat_settings:{enabled:true,rate_pct:19},
 window_settings:{base:5,enabled:true,minimum:35,gradient_per_sqm:3,contract_reduction_pct:REDUCTION}
};
let cfg=clone(FALLBACK),remote,revisit=null;
onReturn(()=>revisit?.());
function loadRemote(fresh){
 if(fresh)remote=undefined;
 return remote??=(async()=>{
  const rows=(table,q)=>publicSelect(table,q).then(r=>r.ok?r.json():[]);
  const [prices,lists]=await Promise.allSettled([rows('pricing_config','select=key,value&is_public=eq.true'),rows('frankiflow_checklists','select=service_key,label_de,label_en,sections')]);
  if(prices.status==='fulfilled'&&prices.value?.length){
   const next=clone(FALLBACK);
   for(const row of prices.value)if(row?.key&&row.value&&typeof row.value==='object')next[row.key]=row.value;
   next.service_settings=withoutRetired(next.service_settings);
   if(!next.window_settings.contract_reduction_pct)next.window_settings={...next.window_settings,contract_reduction_pct:next.contract_settings?.base_reduction_pct||REDUCTION};
   cfg=next;
  }else remote=undefined;
  if(lists.status==='fulfilled'&&lists.value?.length)applyChecklistRows(lists.value.filter(r=>!isRetired(r?.service_key)));
 })();
}
const freqs=()=>cfg.frequency_settings?.options?.length?cfg.frequency_settings.options:FALLBACK.frequency_settings.options;
const freqOf=key=>freqs().find(f=>f.key===key)||freqs()[0];
const still=matchMedia('(prefers-reduced-motion: reduce)');
const KEY='ff-estimate';
const saved=()=>{try{return JSON.parse(sessionStorage.getItem(KEY))||{}}catch{return {}}};
const save=v=>{try{sessionStorage.setItem(KEY,JSON.stringify({...saved(),...v}))}catch{}};
const track=(name,data={})=>window.frankiflowAnalytics?.capture(name,{service_key:calc?.serviceKey,language:lang,...data});

/* ---------- Home page ---------- */
export function teaser(l){
 setLang(l);const box=$('#teaser');if(!box)return;
 // A changed amount settles into place; the amount itself is written at once, so nothing is read out twice.
 const show=(id,v)=>{const el=$(id),text=money(v);if(el.textContent===text)return;const first=el.textContent==='–';el.textContent=text;if(!first&&!still.matches)el.animate([{opacity:.35,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:260,easing:'cubic-bezier(.2,.7,.15,1)'})};
 const run=()=>{
  const key=$('input[name=tservice]:checked',box).value,area=Number($('#tarea').value),freq=freqOf($('#tfreq').value);
  const r=calculatePricing(cfg,{serviceKey:key,windowOnly:false,area,freq,months:1,newCustomer:true,deep:false,equipment:false,vat:false,windows:false,windowArea:0});
  $('#tareaOut').textContent=area+' m²';show('#tvisit',r.visitTotal);show('#tmonth',r.monthly);show('#tfirst',r.firstMonth);$('#tfirst').parentElement.hidden=!r.promoPct;
  return {serviceKey:key,areaSqm:area,frequency:freq.key};
 };
 box.addEventListener('input',()=>save(run()));
 $('#tgo').addEventListener('click',()=>save(run()));
 const s=saved(),radio=s.serviceKey&&$(`input[name=tservice][value="${CSS.escape(s.serviceKey)}"]`,box);
 if(radio)radio.checked=true;if(s.areaSqm)$('#tarea').value=s.areaSqm;if(s.frequency)$('#tfreq').value=s.frequency;
 run();loadRemote().then(()=>box.isConnected&&run());
}

/* ---------- Preisrechner ---------- */
const PHOTO={buero:'work',airbnb:'bed',treppenhaus:'stairwell',fenster:'glass'};
const PRESETS={buero:[50,100,250,500,1000],airbnb:[30,45,60,80,120],treppenhaus:[40,80,120,200,300],fenster:[10,20,40,80,150]};
// The slider is finer for small areas, where most properties are.
const SCALE={areaSqm:[10,1500],windowSqm:[5,400]},RANGE={areaSqm:'areaRange',windowSqm:'windowRange'};
const toArea=(id,pos)=>{const [a,b]=SCALE[id],v=a+(pos/1000)**2*(b-a),step=v<100?5:v<500?10:50;return Math.round(v/step)*step};
const toPos=(id,area)=>{const [a,b]=SCALE[id];return Math.round(Math.sqrt(Math.min(1,Math.max(0,(area-a)/(b-a))))*1000)};
const WEEKS={1:[2],2:[1,3],3:[0,2,4],4:[0,1,3,4],5:[0,1,2,3,4]};
function dots(visits){
 const on=new Set(),week=(w,n)=>(WEEKS[n]||WEEKS[5]).forEach(d=>on.add(w*5+d));
 if(visits>=4)[0,1,2,3].forEach(w=>week(w,Math.min(5,Math.round(visits/4))));else if(visits===3)[0,1,2].forEach(w=>week(w,1));else if(visits===2){week(0,1);week(2,1)}else week(0,1);
 return `<svg viewBox="0 0 54 42" aria-hidden="true">${Array.from({length:20},(_,i)=>`<circle cx="${5+i%5*11}" cy="${5+Math.floor(i/5)*10.6}" r="3.6"${on.has(i)?' class="on"':''}/>`).join('')}</svg>`;
}
const tweens=new WeakMap();
function tween(el,value){
 const from=tweens.get(el)?.now,job={now:from??value};tweens.set(el,job);
 if(from===undefined||from===value||still.matches||document.hidden){job.now=value;el.textContent=money(value);return}
 const start=performance.now();
 const frame=now=>{if(tweens.get(el)!==job||!el.isConnected)return;const p=Math.min(1,Math.max(0,(now-start)/420)),k=1-(1-p)**3;job.now=p<1?from+(value-from)*k:value;el.textContent=money(job.now);if(p<1)requestAnimationFrame(frame)};
 requestAnimationFrame(frame);
}

export function page(l,wanted,openRequest){
 setLang(l);const root=$('#calc'),form=$('#calculatorForm');if(!root)return;const de=l==='de',w=(d,e)=>de?d:e;
 const s={areaSqm:100,windowSqm:20,...saved()};if(wanted)s.serviceKey=wanted;
 const chosen=name=>$(`input[name=${name}]:checked`,form)?.value;
 const on=id=>$('#'+id).checked&&!$('#'+id+'Wrap').hidden;
 const num=(id,max)=>Math.min(max,Math.max(0,Number($('#'+id).value)||0));
 const label=k=>k==='fenster'?t('windowCleaning'):de?cfg.service_settings.services[k]?.label:SERVICE_EN[k]||cfg.service_settings.services[k]?.label;
 let before=null,liveTimer;

 function services(){const list=Object.entries(cfg.service_settings?.services||{}).filter(([,v])=>v?.enabled!==false).map(([k])=>k);if(cfg.window_settings?.enabled!==false)list.push('fenster');return list}
 function options(){
  const list=services(),want=chosen('serviceKey')||s.serviceKey,sel=list.includes(want)?want:list[0];
  $('#serviceOptions').innerHTML=list.map(k=>`<label class="kcard"><input type="radio" name="serviceKey" value="${escapeHtml(k)}"${k===sel?' checked':''}><span class="kcb"><img src="/assets/img/${PHOTO[k]||'crew'}-800.webp" alt=""><i class="ktick"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></i><span class="kct"><strong>${escapeHtml(label(k)||k)}</strong><small>${escapeHtml(SERVICE_HINTS[lang][k]||'')}</small><b data-card="${escapeHtml(k)}"></b></span></span></label>`).join('');
  const fw=chosen('frequency')||s.frequency||(sel==='fenster'?'once':'weekly1'),fs=freqOf(fw).key;
  $('#frequencyOptions').innerHTML=freqs().map(o=>`<label><input type="radio" name="frequency" value="${escapeHtml(o.key)}"${o.key===fs?' checked':''}><span>${dots(Number(o.visits_per_month)||1)}<strong>${escapeHtml(de?o.label:FREQ_EN[o.key]||o.label)}</strong></span></label>`).join('');
  const months=(cfg.contract_settings?.months||FALLBACK.contract_settings.months).map(String),cw=String(chosen('contractMonths')||s.contractMonths||months[0]),cs=months.includes(cw)?cw:months[0];
  $('#contractOptions').innerHTML=months.map(m=>{const pct=Number(cfg.contract_settings?.base_reduction_pct?.[m])||0;return `<label><input type="radio" name="contractMonths" value="${m}"${m===cs?' checked':''}><span><strong>${m} ${m==='1'?t('month'):t('months')}</strong><small>${pct?`−${pct} %`:w('flexibel','flexible')}</small></span></label>`}).join('');
  const promo=cfg.promotion_settings||{};$('#promoHint').textContent=promo.enabled?`${Number(promo.first_month_discount_pct||0)}% ${w('Rabatt im ersten Monat','discount in first month')}`:w('Kein Neukundenrabatt aktiv','No new-customer discount active');
 }
 function presets(id,key,value){
  $(`#${id}Presets`).innerHTML=(PRESETS[key]||PRESETS.buero).map(v=>`<button type="button" data-area="${id}" data-value="${v}" aria-pressed="${v===value}">${new Intl.NumberFormat(de?'de-DE':'en-IE').format(v)} m²</button>`).join('');
 }
 function checklist(){
  const u=checklistText(),box=$('#checklistPreview');$('#checklistTitle').textContent=u.title;$('#checklistHint').textContent=u.hint;$('#includeChecklistLabel').textContent=u.include;$('#includeChecklistHint').textContent=u.includeHint;
  $('#viewChecklist').textContent=box.hidden?u.view:u.hide;$('#viewChecklist').setAttribute('aria-expanded',String(!box.hidden));
  if(!box.hidden)box.innerHTML=checklistGroups().map(g=>`<div><h3>${escapeHtml(g.label)}</h3><div class="tgrid">${g.sections.map(x=>checklistSectionHtml(x,true)).join('')}</div></div>`).join('')+`<p>${escapeHtml(u.note)}</p>`;
 }
 function state(){
  const serviceKey=chosen('serviceKey')||services()[0],windowOnly=serviceKey==='fenster',freq=freqOf(chosen('frequency'));
  return {serviceKey,windowOnly,area:windowOnly?0:num('areaSqm',100000),freq,months:freq.key==='once'?1:Number(chosen('contractMonths'))||1,newCustomer:$('#newCustomer').checked,deep:!windowOnly&&on('deepCleaning'),equipment:!windowOnly&&on('equipment'),vat:on('includeVat'),windows:windowOnly||on('windowCleaning'),windowArea:num('windowSqm',10000)};
 }
 function run(){
  const windowOnly=chosen('serviceKey')==='fenster',off=k=>cfg[k]?.enabled===false;
  $('#deepCleaningWrap').hidden=windowOnly||off('deep_cleaning_settings');$('#equipmentWrap').hidden=windowOnly||off('equipment_settings');$('#windowCleaningWrap').hidden=windowOnly||off('window_settings');$('#includeVatWrap').hidden=off('vat_settings');$('#extrasNone').hidden=!windowOnly;
  const st=state(),r=calculatePricing(cfg,st),once=st.freq.key==='once';setCalc({...r,serviceLabel:localizedServiceLabel(r)});
  $('#areaFieldWrap').hidden=windowOnly;$('#windowAreaWrap').hidden=!st.windows;$('#termWrap').hidden=once;
  // The glass area belongs to the option that needs it: step 2 for windows only, otherwise below the extras.
  const home=windowOnly?$('#areaFieldWrap'):$('.kxs',form);if(home.nextElementSibling!==$('#windowAreaWrap'))home.after($('#windowAreaWrap'));
  for(const id in RANGE){const v=num(id,1e5),range=$('#'+RANGE[id]);if(document.activeElement!==range)range.value=toPos(id,v);range.style.setProperty('--p',toPos(id,v)/10+'%');range.setAttribute('aria-valuetext',v+' m²');presets(id,id==='windowSqm'?'fenster':st.serviceKey,v)}
  const tip=$('#areaTip'),low=!windowOnly&&st.area>0&&r.floorVisitNet>0&&!st.deep&&r.floorVisitNet===Number(cfg.service_settings.minimum_cleaning_charge);
  tip.hidden=!(st.area===0||low||st.area>1500);tip.textContent=st.area===0?w('Bitte geben Sie eine Fläche ein. Angezeigt wird der Mindestpreis.','Please enter an area. The minimum price is shown.'):low?w(`Für diese Größe gilt der Mindestpreis von ${money(r.floorVisitNet)} netto pro Termin.`,`The minimum price of ${money(r.floorVisitNet)} net per visit applies to this size.`):w('Bei großen Flächen klären wir den genauen Preis bei einer Besichtigung.','For large areas we confirm the exact price during a site visit.');

  // Comparison prices: every service and every extra for the current selection.
  const visit=change=>calculatePricing(cfg,{...st,...change}).visitTotal;
  for(const el of $$('[data-card]',form)){const k=el.dataset.card,win=k==='fenster',price=win?visit({serviceKey:k,windowOnly:true,windows:true,area:0,deep:false,equipment:false}):visit({serviceKey:k,windowOnly:false,area:windowOnly?num('areaSqm',1e5):st.area,windows:!windowOnly&&st.windows});el.textContent=`${money(price)} / ${w('Termin','visit')}`}
  if(!windowOnly)for(const [id,key] of [['deepCleaning','deep'],['equipment','equipment'],['windowCleaning','windows']])$(`[data-price=${id}]`).textContent='+ '+money(visit({[key]:true})-visit({[key]:false}));

  tween($('#visitPrice'),r.visitTotal);tween($('#monthlyPrice'),r.monthly);tween($('#firstMonthPrice'),r.firstMonth);
  $('#mobileVisitPrice').textContent=money(r.visitTotal);$('#mobileMonthPrice').textContent=money(r.monthly);$('#mobileMonth').hidden=once;
  $('#monthlyLabel').textContent=once?w('Gesamt, einmalig','Total, one-off'):t('perMonth');$('#firstMonthLabel').textContent=once?w('Als Neukunde','As a new customer'):t('firstMonth');
  $('#promotionBox').hidden=!r.promoPct;$('#discountLabel').textContent=`${r.promoPct}% ${t('discount')}`;$('#vatStatus').textContent=r.vatRate?t('vatIncluded'):t('vatNotIncluded');
  $('#contractSaving').textContent=r.reductionPct?`${r.reductionPct}% ${w('Vorteil auf den Basisanteil','saving on the base component')}`:'';
  const parts=[[w('Reinigung','Cleaning'),r.floorVisit],[w('Equipment','Equipment'),r.equipmentVisit],[t('windowCleaning'),r.windowOnly||r.windows?r.windowCharge:0]].map((p,i)=>[...p,i]).filter(p=>p[1]>0);
  $('#priceBar').innerHTML=parts.map(([,v,i])=>`<i class="k${i}" style="flex-grow:${v}"></i>`).join('');$('#priceKey').innerHTML=parts.map(([n,v,i])=>`<li class="k${i}"><span>${escapeHtml(n)}</span><b>${money(v)}</b></li>`).join('');
  $('#breakdownRows').innerHTML=summaryRows(r).map(([a,b])=>`<div><span>${escapeHtml(a)}</span><b>${escapeHtml(b)}</b></div>`).join('');
  const photo=`/assets/img/${PHOTO[st.serviceKey]||'crew'}-800.webp`;if($('#resultPhoto').getAttribute('src')!==photo)$('#resultPhoto').src=photo;
  const extras=[st.deep,st.equipment,st.windows&&!windowOnly].filter(Boolean).length;
  $('#sumService').textContent=label(st.serviceKey);$('#sumArea').textContent=(windowOnly?st.windowArea:st.area)+' m²';$('#sumFrequency').textContent=de?st.freq.label:FREQ_EN[st.freq.key]||st.freq.label;$('#sumExtras').textContent=extras?`${extras} ${w('gewählt','selected')}`:w('keine','none');
  clearTimeout(liveTimer);liveTimer=setTimeout(()=>{if(root.isConnected)$('#priceLive').textContent=`${money(r.visitTotal)} ${t('perVisit')}`},900);
  checklist();window.dispatchEvent(new CustomEvent('frankiflow:calculator-updated',{detail:calc}));
 }
 function remember(){
  const v={serviceKey:chosen('serviceKey'),frequency:chosen('frequency'),contractMonths:chosen('contractMonths')};
  for(const id of ['areaSqm','windowSqm'])v[id]=$('#'+id).value;
  for(const id of ['newCustomer','deepCleaning','equipment','windowCleaning','includeVat','includeChecklist'])v[id]=$('#'+id).checked;
  save(v);
 }
 const pickFrequency=key=>{const el=$(`input[name=frequency][value="${CSS.escape(key)}"]`,form);if(el)el.checked=true};

 for(const id of ['areaSqm','windowSqm'])$('#'+id).value=s[id];
 for(const id of ['newCustomer','deepCleaning','equipment','windowCleaning','includeVat','includeChecklist'])if(typeof s[id]==='boolean')$('#'+id).checked=s[id];
 options();if(wanted==='fenster')pickFrequency('once');$('#breakdown').open=innerHeight>=1000;run();

 form.addEventListener('submit',e=>e.preventDefault());
 root.addEventListener('input',e=>{
  const el=e.target;
  for(const id in RANGE)if(el.id===RANGE[id])$('#'+id).value=toArea(id,Number(el.value));
  if(el.name==='serviceKey'){if(el.value==='fenster'){before=chosen('frequency');pickFrequency('once')}else if(before){pickFrequency(before);before=null}}
  if(el.name==='frequency')before=null;
  if(/^(customer|serviceDate)/.test(el.id))return;
  run();remember();
 });
 root.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.area){const {area,value}=b.dataset;$('#'+area).value=value;run();remember();$(`[data-area=${area}][data-value="${value}"]`)?.focus();return}
  if(b.dataset.jump){$('#kstep'+b.dataset.jump).scrollIntoView({behavior:still.matches?'auto':'smooth'});return}
  if(b.id==='viewChecklist'){const box=$('#checklistPreview');box.hidden=!box.hidden;checklist()}
  if(b.id==='printQuote'){track('estimate_print_started');printDoc('quote')}
  if(b.id==='requestService'){track('estimate_request_opened');openRequest(estimate())}
  if(b.id==='printInvoice')createInvoice(b);
  if(b.id==='downloadQuote'){const note=$('#pdfNote');b.disabled=true;note.textContent=w('PDF wird erstellt …','Creating the PDF …');try{await downloadQuotePdf();note.textContent='';track('estimate_pdf_downloaded')}catch(err){console.error(err);note.textContent=w('Das PDF konnte nicht erstellt werden. Bitte „Drucken“ nutzen und dort als PDF sichern.','The PDF could not be created. Please use “Print” and save as PDF there.')}b.disabled=false}
 });
 $('#mobilePriceBar').addEventListener('click',()=>$('#result').scrollIntoView({behavior:still.matches?'auto':'smooth'}));

 const seen=new IntersectionObserver(es=>$('#mobilePriceBar')?.classList.toggle('away',es.at(-1).isIntersecting));seen.observe($('#result'));
 const steps=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){const n=e.target.id.slice(-1);$$('[data-jump]',root).forEach(b=>b.toggleAttribute('data-now',b.dataset.jump===n))}},{rootMargin:'-35% 0px -55%'});$$('.kstep',form).forEach(x=>steps.observe(x));
 const reload=fresh=>loadRemote(fresh).then(()=>{if(root.isConnected){options();run()}});
 reload();detectAdmin(root);revisit=()=>reload(true);
 return ()=>{seen.disconnect();steps.disconnect();clearTimeout(liveTimer);revisit=null};
}

function estimate(){
 const v=id=>$('#'+id)?.value.trim()||'',once=calc.freq.key==='once';
 return {name:v('customerName'),email:v('customerEmail'),phone:v('customerPhone'),company:v('customerCompany'),label:calc.serviceLabel,visit:money(calc.visitTotal),month:once?'':money(calc.monthly),first:calc.promoPct?money(calc.firstMonth):'',once,
  row:{service_key:calc.serviceKey,frequency_key:calc.freq.key,area_sqm:calc.area||null,contract_months:calc.months,window_sqm:calc.windows?calc.windowArea||0:0,equipment_by_frankiflow:!!calc.equipment,deep_cleaning:!!calc.deep,estimated_monthly:Math.round(calc.monthly*100)/100},
  snapshot:{service_label:calc.serviceLabel,frequency_label:$('#sumFrequency').textContent,area_label:calc.windowOnly?(lang==='de'?'Glasfläche':'Glass area'):(lang==='de'?'Reinigungsfläche':'Floor area'),area_sqm:Number(calc.windowOnly?calc.windowArea:calc.area)||0,visit_price:money(calc.visitTotal),monthly_price:money(calc.monthly),first_month_price:money(calc.firstMonth),breakdown:summaryRows(calc).map(r=>r.join(': ')).join('\n'),address:v('customerAddress')}};
}

/* ---------- Invoices, only for a signed-in administrator (/calculator/?admin=1) ---------- */
let isAdmin=false;
const database=()=>import('/assets/backend.js').then(m=>m.db);
async function detectAdmin(root){
 if(!new URLSearchParams(location.search).has('admin'))return;
 try{
  const db=await database(),{data:{session}}=await db.auth.getSession();if(!session)return;
  const {data}=await db.from('pricing_admin_users').select('role,active').eq('user_id',session.user.id).eq('active',true).maybeSingle();
  if(data?.role==='admin'&&root.isConnected){isAdmin=true;$('#printInvoice').hidden=false;$('#serviceDateWrap').hidden=false;$('#customerData').open=true}
 }catch(error){console.warn('Admin mode unavailable',error)}
}
async function createInvoice(button){
 const w=(d,e)=>lang==='de'?d:e;
 if(!isAdmin)return alert(w('Bitte im FrankiFlow Admin anmelden.','Please sign in through FrankiFlow admin.'));
 if(!$('#customerName').value.trim()||!$('#customerAddress').value.trim()){$('#customerData').open=true;return alert(w('Bitte Name und Adresse eintragen.','Please enter customer name and address.'))}
 button.disabled=true;
 try{
  const db=await database(),call=async name=>{const {data,error}=await db.rpc(name);if(error)throw error;return data};
  const billing=await call('frankiflow_private_billing'),number=await call('reserve_invoice_number');await printDoc('invoice',billing,number);
 }catch(error){alert(error.message)}finally{button.disabled=false}
}
