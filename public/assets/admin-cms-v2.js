// Visible sections, "About us" and FAQ of the homepage. Saved separately from the website texts.
import { db } from './pricing.js';
import { withoutRetiredText } from './retired-services.js';
import { tr } from './site-i18n-base.js';
import { isDirty, setDirty, toast } from './admin-ui.js';
import { ready } from './admin-base.js';

const $=(s,p=document)=>p.querySelector(s), $$=(s,p=document)=>[...p.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let cmsData=null,activeTab='visibility';

const SECTIONS={
  hero:['Startbild','Opening image','Titel, Untertitel und Buttons','Title, subtitle and buttons'],
  advantages:['Vorteile','Benefits','Kurze Vorteile unter dem Startbild','Short benefits below the opening image'],
  services:['Leistungen','Services','Übersicht aller Leistungen','Overview of all services'],
  about:['Über uns','About us','Geschichte, Team und Vision','Story, team and vision'],
  process:['So läuft es ab','How it works','Schritt für Schritt für Kunden','Step by step for customers'],
  gallery:['Galerie','Gallery','Fotos aus Ihrer Arbeit','Photos of your work'],
  faq:['Häufige Fragen','FAQ','Fragen und Antworten','Questions and answers'],
  contact:['Kontakt','Contact','Formular und Kontaktdaten','Form and contact details']
};
const field=(label,attr,value,rows)=>`<label class="field"><span>${label}</span>${rows?`<textarea ${attr} rows="${rows}">${esc(value)}</textarea>`:`<input ${attr} value="${esc(value)}">`}</label>`;
const languages=(de,en)=>`<div class="langs"><fieldset class="lang-col"><legend><b>DE</b> ${tr('Deutsch','German')}</legend>${de}</fieldset><fieldset class="lang-col"><legend><b>EN</b> ${tr('Englisch','English')}</legend>${en}</fieldset></div>`;
const number=index=>`<span class="no">${String(index+1).padStart(2,'0')}</span>`;
const status=on=>on?tr('Sichtbar','Visible'):tr('Ausgeblendet','Hidden');

function aboutTemplate(section,index){
  return `<article class="card" data-about-section="${index}"><header class="card-head"><h3>${number(index)} ${tr('Abschnitt','Section')}</h3></header>${languages(
    field(tr('Überschrift','Heading'),'data-about-heading-de',section.heading_de)+field('Text','data-about-body-de',section.body_de,9),
    field(tr('Überschrift','Heading'),'data-about-heading-en',section.heading_en)+field('Text','data-about-body-en',section.body_en,9))}</article>`;
}
function faqTemplate(item,index,open=false){
  return `<details class="card faq-item" data-faq-item ${open?'open':''}><summary>${number(index)}<strong>${esc(tr(item.question_de,item.question_en)||tr('Neue Frage','New question'))}</strong></summary>${languages(
    field(tr('Frage','Question'),'data-faq-question-de',item.question_de)+field(tr('Antwort','Answer'),'data-faq-answer-de',item.answer_de,5),
    field(tr('Frage','Question'),'data-faq-question-en',item.question_en)+field(tr('Antwort','Answer'),'data-faq-answer-en',item.answer_en,5))}<button type="button" class="btn ghost small danger-text" data-remove-faq-v2>${tr('Frage entfernen','Remove question')}</button></details>`;
}

function render(openFaq=[]){
  const host=$('#homepageCmsV2'),d=cmsData,visible=d.section_visibility||{};
  const tab=(key,label)=>`<button type="button" class="chip" aria-pressed="${key===activeTab}" data-cms-tab="${key}">${label}</button>`;
  host.innerHTML=`
    <h2 class="section-title">${tr('Bereiche der Startseite','Homepage sections')}</h2>
    <div class="chips">${tab('visibility',tr('Sichtbarkeit','Visibility'))}${tab('about',tr('Über uns','About us'))}${tab('faq',tr('Häufige Fragen','FAQ'))}</div>
    <div data-cms-panel="visibility"><div id="sectionVisibilityGridV2" class="toggles">${Object.entries(SECTIONS).map(([key,text])=>{const on=visible[key]!==false;return `<label class="switch toggle"><input type="checkbox" data-section-visible="${key}" ${on?'checked':''}><i></i><span><strong>${tr(text[0],text[1])}</strong><small>${tr(text[2],text[3])}</small></span><em>${status(on)}</em></label>`}).join('')}</div></div>
    <div data-cms-panel="about"><section class="card">${languages(
      field(tr('Kleine Zeile','Small line'),'data-cms-field="about_eyebrow"',d.about_eyebrow||'Über uns')+field(tr('Überschrift','Heading'),'data-cms-field="about_title"',d.about_title||'Von einer Idee zu FrankiFlow'),
      field(tr('Kleine Zeile','Small line'),'data-cms-field="about_eyebrow_en"',d.about_eyebrow_en||'About Us')+field(tr('Überschrift','Heading'),'data-cms-field="about_title_en"',d.about_title_en||'From an Idea to FrankiFlow'))}</section>
      <p class="hint">${tr('Absätze mit einer Leerzeile trennen.','Separate paragraphs with a blank line.')}</p><div id="aboutSectionsV2">${(d.about_sections||[]).map(aboutTemplate).join('')}</div></div>
    <div data-cms-panel="faq"><section class="card">${languages(
      field(tr('Kleine Zeile','Small line'),'data-cms-field="faq_eyebrow"',d.faq_eyebrow||'Häufige Fragen')+field(tr('Überschrift','Heading'),'data-cms-field="faq_title"',d.faq_title||'Gebäudereinigung in Frankfurt: kurz beantwortet.')+field(tr('Einleitung','Introduction'),'data-cms-field="faq_intro"',d.faq_intro,3),
      field(tr('Kleine Zeile','Small line'),'data-cms-field="faq_eyebrow_en"',d.faq_eyebrow_en||'Frequently Asked Questions')+field(tr('Überschrift','Heading'),'data-cms-field="faq_title_en"',d.faq_title_en||'Cleaning in Frankfurt: Quick Answers.')+field(tr('Einleitung','Introduction'),'data-cms-field="faq_intro_en"',d.faq_intro_en,3))}</section>
      <div id="faqAdminItemsV2">${(d.faq_items||[]).map((item,i)=>faqTemplate(item,i,openFaq.includes(i))).join('')||`<p class="empty">${tr('Noch keine Fragen.','No questions yet.')}</p>`}</div>
      <button type="button" id="addFaqItemV2" class="btn ghost add">+ ${tr('Frage hinzufügen','Add question')}</button></div>
    <div class="save-bar"><span id="cmsV2State" role="status"></span><button type="button" id="saveCmsV2" class="btn primary">${tr('Bereiche speichern','Save sections')}</button></div>`;
  $$('[data-cms-tab]',host).forEach(button=>button.onclick=()=>showTab(button.dataset.cmsTab));
  $$('[data-section-visible]',host).forEach(input=>input.onchange=()=>{$('em',input.closest('label')).textContent=status(input.checked)});
  $$('[data-remove-faq-v2]',host).forEach(button=>button.onclick=()=>{
    const items=$$('[data-faq-item]'),index=items.indexOf(button.closest('[data-faq-item]'));
    change(data=>data.faq_items.splice(index,1),items.flatMap((el,i)=>el.open&&i!==index?[i>index?i-1:i]:[]));
  });
  $('#addFaqItemV2').onclick=()=>{
    const open=openItems();change(data=>data.faq_items.push({}),[...open,cmsData.faq_items.length]);
    const last=$('#faqAdminItemsV2').lastElementChild;last.scrollIntoView({behavior:'smooth',block:'center'});$('input',last).focus({preventScroll:true});
  };
  $('#saveCmsV2').onclick=save;
  showTab(activeTab);
}
function showTab(name){
  activeTab=name;
  $$('[data-cms-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cmsTab===name)));
  $$('[data-cms-panel]').forEach(p=>{p.hidden=p.dataset.cmsPanel!==name});
}
const openItems=()=>$$('[data-faq-item]').flatMap((el,i)=>el.open?[i]:[]);

/** What is in the form now. Stored visibility keys without a switch keep their value. */
function collect(){
  const value=(name,el)=>$(`[data-${name}]`,el).value.trim(),payload={section_visibility:{...cmsData.section_visibility}};
  $$('[data-section-visible]').forEach(el=>{payload.section_visibility[el.dataset.sectionVisible]=el.checked});
  payload.about_sections=$$('[data-about-section]').map(el=>({heading_de:value('about-heading-de',el),heading_en:value('about-heading-en',el),body_de:value('about-body-de',el),body_en:value('about-body-en',el)}));
  payload.faq_items=$$('[data-faq-item]').map(el=>({question_de:value('faq-question-de',el),answer_de:value('faq-answer-de',el),question_en:value('faq-question-en',el),answer_en:value('faq-answer-en',el)}));
  $$('[data-cms-field]').forEach(el=>{payload[el.dataset.cmsField]=el.value.trim()});
  return payload;
}
function change(edit,open){cmsData={...cmsData,...collect()};edit(cmsData);render(open);setDirty('cms',true)}

async function load(){
  if(isDirty('cms'))return;
  const fields='section_visibility,about_eyebrow,about_title,about_eyebrow_en,about_title_en,about_sections,faq_eyebrow,faq_title,faq_intro,faq_eyebrow_en,faq_title_en,faq_intro_en,faq_items';
  const {data,error}=await db.from('frankiflow_site_settings').select(fields).eq('id',1).maybeSingle();
  if(error||!data){$('#homepageCmsV2').innerHTML=`<p class="notice error">${tr('Die Bereiche konnten nicht geladen werden. Bitte laden Sie die Seite neu.','The sections could not be loaded. Please reload the page.')}</p>`;return}
  const list=value=>Array.isArray(value)?value:[];
  cmsData={...data,about_sections:list(data.about_sections),faq_items:list(data.faq_items).map(item=>Object.fromEntries(Object.entries(item).map(([key,value])=>[key,withoutRetiredText(value)])))};
  render();
}
async function save(){
  const payload=collect(),button=$('#saveCmsV2');
  if(payload.about_sections.some(x=>Object.values(x).some(v=>!v))){showTab('about');toast(tr('Bitte jeden Über-uns-Abschnitt auf Deutsch und Englisch ausfüllen.','Please fill in every About us section in German and English.'),true);return}
  if(payload.faq_items.some(x=>Object.values(x).some(v=>!v))){showTab('faq');toast(tr('Jede Frage braucht Frage und Antwort auf Deutsch und Englisch.','Every question needs a question and an answer in German and English.'),true);return}
  button.disabled=true;button.classList.add('busy');
  const {data:{session}}=await db.auth.getSession();
  const {error}=session?await db.from('frankiflow_site_settings').update({...payload,updated_at:new Date().toISOString(),updated_by:session.user.id}).eq('id',1):{error:{message:tr('Bitte erneut anmelden.','Please sign in again.')}};
  button.disabled=false;button.classList.remove('busy');
  if(error){toast(tr('Fehler: ','Error: ')+error.message,true);return}
  cmsData={...cmsData,...payload};setDirty('cms',false);toast(tr('Bereiche gespeichert','Sections saved'));
}

$('#homepageCmsV2').dataset.dirtyArea='cms';
$('#homepageCmsV2').addEventListener('input',()=>setDirty('cms',true));
window.addEventListener('frankiflow:language',()=>{if(cmsData){const open=openItems();cmsData={...cmsData,...collect()};render(open)}});
ready.then(load);
