// Current language and estimate, plus the helpers that the screen, print and PDF views all use.
import { localizeChecklistSections } from './checklists.js';
import { TEXT, SERVICE_EN } from './calculator-text.js';

export const $=(s,p=document)=>p.querySelector(s);
export const $$=(s,p=document)=>[...p.querySelectorAll(s)];

export let lang=['de','en'].includes(localStorage.getItem('frankiflow-lang'))?localStorage.getItem('frankiflow-lang'):(localStorage.getItem('ff-price-lang')==='en'?'en':'de');
export let calc=null;
// Importers read lang and calc as live bindings; only these functions may reassign them.
export function setLang(value){lang=value}
export function setCalc(value){calc=value}

export const t=k=>TEXT[lang]?.[k]||k;
export const money=v=>new Intl.NumberFormat(lang==='de'?'de-DE':'en-IE',{style:'currency',currency:'EUR'}).format(Number(v)||0);
export const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function checklistText(){return lang==='de'
  ?{title:'Leistungscheckliste',hint:'Sehen Sie, welche Standardleistungen für die gewählte Reinigung enthalten sind.',view:'Checkliste ansehen',hide:'Checkliste schließen',include:'Checkliste der Kostenschätzung beifügen',includeHint:'Die Leistungscheckliste wird der Kostenschätzung als zusätzliche PDF-Seite(n) beigefügt.',deep:'Erweiterte Grundreinigung',windows:'Fensterreinigung',selected:'Ausgewählte Reinigung',optional:'Nur nach ausdrücklicher Vereinbarung',scope:'Leistungsumfang',page:'LEISTUNGSCHECKLISTE',note:'Die Checkliste beschreibt den Standard-Leistungsumfang. Maßgeblich sind die konkret vereinbarten Leistungen und die Gegebenheiten vor Ort.'}
  :{title:'Service checklist',hint:'Review the standard tasks included for the selected cleaning service.',view:'View checklist',hide:'Close checklist',include:'Attach checklist to estimate',includeHint:'The service checklist will be included as additional PDF page(s) with the estimate.',deep:'Extended deep cleaning',windows:'Window cleaning',selected:'Selected cleaning',optional:'Only when specifically agreed',scope:'Service scope',page:'SERVICE CHECKLIST',note:'The checklist describes the standard service scope. The specifically agreed services and on-site conditions remain decisive.'};}

export function localizedServiceLabel(result){return lang==='en'?(SERVICE_EN[result.serviceKey]||result.service?.label||result.serviceKey):(result.service?.label||result.serviceKey)}

export const isOnce=result=>result?.freq?.key==='once';

// The wording around the prices: a one-off job has no months and no contract.
export function priceTexts(result){
  const w=(d,e)=>lang==='de'?d:e,once=isOnce(result);
  return {
    caption:result.promoPct?(once?w('Einmalig, als Neukunde','One-off, as a new customer'):w('1. Vertragsmonat','1st contract month')):(once?w('Gesamt, einmalig','Total, one-off'):w('Monatlicher Betrag','Monthly amount')),
    line:once?`${money(result.monthly)} ${w('einmalig','one-off')}`:`${money(result.monthly)} / ${w('Monat','month')}`,
    regular:once?w('Gesamt, einmalig','Total, one-off'):w('Regulärer Monat','Regular month'),
    promo:once?w('Mit Neukundenrabatt','With new-customer discount'):w('1. Monat mit Neukundenrabatt','1st month with new-customer discount'),
    term:once?[w('Häufigkeit','Frequency'),w('Einmalig','One-off')]:[w('Vertragslaufzeit','Contract duration'),`${result.months} ${result.months===1?t('month'):t('months')}`]
  };
}

export function summaryRows(result){
  const visitWord=lang==='de'?'Termin':'visit';
  const rows=[];
  rows.push([lang==='de'?'Leistung':'Service',localizedServiceLabel(result)]);
  rows.push([lang==='de'?'Häufigkeit':'Frequency',isOnce(result)?(lang==='de'?'Einmalig':'One-off'):result.visits===1?(lang==='de'?'1 Termin/Monat':'1 visit/month'):`${result.visits} ${t('visitsMonth')}`]);
  if(result.windowOnly)rows.push([lang==='de'?'Glasfläche':'Glass area',`${Number(result.windowArea||0)} m²`]);
  else rows.push([lang==='de'?'Reinigungsfläche':'Floor area',`${Number(result.area||0)} m²`]);
  if(!result.windowOnly&&result.floorVisit>0)rows.push([lang==='de'?'Reinigung / Termin':'Cleaning / visit',money(result.floorVisit)]);
  if(result.equipmentVisit>0)rows.push([lang==='de'?'Equipment / Termin':'Equipment / visit',money(result.equipmentVisit)]);
  if(result.windowCharge>0)rows.push([`${t('windowCleaning')} / ${visitWord}`,`${money(result.windowCharge)} · ${result.windowArea} m²`]);
  if(result.windowReductionPct>0&&result.windowCharge>0)rows.push([lang==='de'?'Fenster-Laufzeitvorteil':'Window contract saving',`−${result.windowReductionPct}%`]);
  if(result.reductionPct>0&&!result.windowOnly)rows.push([lang==='de'?'Laufzeitvorteil Reinigung':'Cleaning contract saving',`−${result.reductionPct}%`]);
  rows.push([lang==='de'?'Gesamt / Termin':'Total / visit',money(result.visitTotal)]);
  if(!isOnce(result))rows.push([lang==='de'?'Vertragslaufzeit':'Contract duration',`${result.months} ${result.months===1?t('month'):t('months')}`]);
  return rows;
}

export function checklistGroups(){
  if(!calc)return[];const groups=[];const u=checklistText();
  if(calc.windowOnly){const sections=localizeChecklistSections('windows',lang);if(sections.length)groups.push({key:'windows',label:u.windows,sections});return groups;}
  const base=localizeChecklistSections(calc.serviceKey,lang);if(base.length)groups.push({key:calc.serviceKey,label:calc.serviceLabel,sections:base});
  if(calc.deep){const deep=localizeChecklistSections('deep',lang);if(deep.length)groups.push({key:'deep',label:u.deep,sections:deep});}
  if(calc.windows){const windows=localizeChecklistSections('windows',lang);if(windows.length)groups.push({key:'windows',label:u.windows,sections:windows});}
  return groups;
}
