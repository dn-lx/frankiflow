// Statistics and heat map. The numbers come from the Netlify function "statistics" (netlify/lib/visits.mjs).
import { db } from './pricing.js';
import { retryRead } from './retry-read.js';
import { ready } from './admin-base.js';
import { getLanguage, tr } from './site-i18n-base.js';

const $=s=>document.querySelector(s),view=$('[data-panel-view=statistics]');
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const locale=()=>getLanguage()==='en'?'en-GB':'de-DE';
const number=v=>new Intl.NumberFormat(locale()).format(v);
const percent=v=>new Intl.NumberFormat(locale(),{style:'percent',maximumFractionDigits:0}).format(v||0);
const duration=v=>{const s=Math.round(v||0);return s<60?`${s} s`:`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')} min`};
const total=list=>Object.values(list||{}).reduce((a,b)=>a+b,0);

const SITES={main:['Live-Website (main)','Live website (main)'],develop:['Testseite (develop)','Test site (develop)']};
const PERIODS={1:['Heute','Today'],7:['7 Tage','7 days'],30:['30 Tage','30 days'],90:['90 Tage','90 days'],365:['1 Jahr','1 year']};
const DEVICES={desktop:['Computer','Computer'],tablet:['Tablet','Tablet'],phone:['Handy','Phone']};
const MODES={clicks:['Klicks','Clicks'],time:['Verweildauer','Time spent']};
// The pages of the website; the English ones have their own address.
const PAGES=[
  ['/','/en/','Startseite','Home'],['/calculator/','/en/calculator/','Preisrechner','Calculator'],
  ['/bueroreinigung-frankfurt/','/en/office-cleaning-frankfurt/','Büroreinigung','Office cleaning'],
  ['/airbnb-reinigung-frankfurt/','/en/airbnb-cleaning-frankfurt/','Airbnb-Reinigung','Airbnb cleaning'],
  ['/treppenhausreinigung-frankfurt/','/en/stairwell-cleaning-frankfurt/','Treppenhausreinigung','Stairwell cleaning'],
  ['/grundreinigung-frankfurt/','/en/deep-cleaning-frankfurt/','Grundreinigung','Deep cleaning'],
  ['/objektbetreuung-frankfurt/','/en/property-care-frankfurt/','Objektbetreuung','Property care'],
  ['/impressum/','/en/impressum/','Impressum','Legal notice'],['/datenschutz/','/en/datenschutz/','Datenschutz','Privacy policy'],
  ['/company-policy/','/en/company-policy/','Company Policy','Company policy'],
].flatMap(([de,en,nameDe,nameEn])=>[[de,`${nameDe} (Deutsch)`,`${nameEn} (German)`],[en,`${nameDe} (Englisch)`,`${nameEn} (English)`]]);
// Page areas, named by their id or class (public/assets/engagement.js).
const AREAS={
  start:['Titelbild','Opening'],mast:['Kopfzeile & Menü','Header & menu'],seq:['Bildfolge','Picture sequence'],leistungen:['Leistungen','Services'],
  wipe:['Wisch-Effekt','Wipe effect'],nums:['Zahlen','Figures'],preis:['Preisrechner-Hinweis','Calculator teaser'],ablauf:['Ablauf','How it works'],
  about:['Über uns','About us'],einsatzgebiet:['Einsatzgebiet','Service area'],faq:['Häufige Fragen','Questions'],kontakt:['Kontaktformular','Contact form'],
  foot:['Fußzeile','Footer'],panel:['Geöffnetes Fenster','Opened window'],calc:['Preisrechner','Calculator'],prose:['Beschreibung','Description'],
  tasks:['Aufgabenliste','Task list'],others:['Weitere Leistungen','Other services'],legal:['Text','Text'],
};
const EVENTS={enquiry_submitted:['Anfrage gesendet','Enquiry sent'],estimate_pdf_downloaded:['PDF heruntergeladen','PDF downloaded'],estimate_print_started:['Schätzung gedruckt','Estimate printed'],estimate_request_opened:['Besichtigung angefragt (geöffnet)','Site visit form opened']};
const named=(list,key)=>list[key]?tr(...list[key]):key;
const pageName=path=>{const page=PAGES.find(p=>p[0]===path);return page?tr(page[1],page[2]):path};
const region=(type,code)=>{try{return new Intl.DisplayNames([locale()],{type}).of(code)}catch{return code}};
const other=name=>name==='other'?tr('Andere','Other'):name;

const state={site:location.hostname.startsWith('develop--')?'develop':'main',days:30,page:'/',device:null,mode:'clicks'};
let data=null,turn=0;

/* ---------- Building blocks ---------- */
const chips=(name,list,active)=>`<div class="chips" role="group">${Object.entries(list).sort((a,b)=>Object.keys(list).indexOf(a[0])-Object.keys(list).indexOf(b[0])).map(([key,label])=>`<button type="button" class="chip" data-set="${name}" data-value="${key}" aria-pressed="${String(active)===key}">${tr(...label)}</button>`).join('')}</div>`;

const TOP=6;
function ranking(list,label=key=>key,{base=total(list),empty=tr('Noch keine Daten.','No data yet.')}={}){
  const rows=Object.entries(list||{}).sort((a,b)=>b[1]-a[1]);
  if(!rows.length)return `<p class="hint">${empty}</p>`;
  const max=rows[0][1],row=([key,value])=>`<div><span>${esc(label(key))}</span><i style="--w:${value/max}"></i><b>${number(value)}</b><small>${percent(value/base)}</small></div>`;
  const rest=rows.slice(TOP);
  return `<div class="bars stat-bars">${rows.slice(0,TOP).map(row).join('')}</div>${rest.length?`<details class="more"><summary>${tr(`${rest.length} weitere`,`${rest.length} more`)}</summary><div class="bars stat-bars">${rest.map(row).join('')}</div></details>`:''}`;
}
const card=(title,body,hint='')=>`<section class="card"><header class="card-head"><div><h3>${title}</h3>${hint?`<p>${hint}</p>`:''}</div></header>${body}</section>`;

function columns(items,unit){
  const max=Math.max(1,...items.map(x=>x.value)),step=Math.ceil(items.length/8);
  return `<div class="cols" style="--n:${items.length}">${items.map((x,i)=>`<div class="col" tabindex="0" role="img" aria-label="${esc(x.name)}: ${esc(x.tip||number(x.value)+' '+unit)}" data-tip="${esc(x.name)}: ${esc(x.tip||number(x.value)+' '+unit)}"><i style="--h:${x.value/max}"></i>${i%step===0?`<small>${esc(x.short)}</small>`:''}</div>`).join('')}</div>`;
}

/** One column per day; longer periods are added up per week or month. */
function visitorColumns(days){
  const date=(value,options)=>new Date(value+'T12:00').toLocaleDateString(locale(),options),groups=[];
  for(const day of days){
    const key=days.length>90?day.date.slice(0,7):null,last=groups.at(-1);
    const joins=last&&(key?last.key===key:days.length>30&&last.count<7);
    if(joins){last.visitors+=day.visitors;last.views+=day.views;last.count++;last.to=day.date}
    else groups.push({key,count:1,from:day.date,to:day.date,visitors:day.visitors,views:day.views});
  }
  return groups.map(g=>{
    const short={day:'numeric',month:'numeric'};
    const name=g.key?date(g.from,{month:'long',year:'numeric'}):g.count>1?`${date(g.from,short)} – ${date(g.to,short)}`:date(g.from,{weekday:'short',day:'numeric',month:'long'});
    return {name,short:g.key?date(g.from,{month:'short'}):date(g.from,short),value:g.visitors,views:g.views,tip:`${number(g.visitors)} ${tr('Besucher','visitors')}, ${number(g.views)} ${tr('Aufrufe','views')}`};
  });
}

function change(now,before,lessIsBetter=false){
  if(!before)return '';
  const diff=(now-before)/before;
  if(Math.abs(diff)<.005)return `<em>${tr('unverändert','unchanged')}</em>`;
  return `<em class="${diff>0!==lessIsBetter?'good':'bad'}">${diff>0?'▲ +':'▼ −'}${percent(Math.abs(diff))} <small>${tr('zum Zeitraum davor','vs. the period before')}</small></em>`;
}

/* ---------- Numbers ---------- */
function render(){
  $('#statSite').innerHTML=chips('site',SITES,state.site);
  $('#statPeriod').innerHTML=chips('days',PERIODS,state.days);
  const {total:t,previous:p,days,active}=data;
  $('#statActive').textContent=active?tr(`${number(active)} gerade auf der Website`,`${number(active)} on the website right now`):tr('Gerade niemand auf der Website','Nobody on the website right now');
  $('#statActive').classList.toggle('on',active>0);
  const visitors=t.visitors||0,views=t.views||0,box=$('#statNumbers');
  if(!views){
    box.innerHTML=`<p class="empty">${data.first?tr('In diesem Zeitraum gab es keine Besuche.','There were no visits in this period.'):state.site==='main'?tr('Für die Live-Website gibt es noch keine Zahlen. Die Zählung beginnt, sobald diese Version auf frankiflow.de veröffentlicht ist.','There are no numbers for the live website yet. Counting starts once this version is published on frankiflow.de.'):tr('Noch keine Besuche gezählt.','No visits counted yet.')}</p>`;
    $('#statHeat').hidden=true;return;
  }
  $('#statHeat').hidden=false;
  const kpi=(label,value,note,hot='')=>`<div class="kpi ${hot}"><span>${label}</span><strong>${value}</strong>${note||'<em></em>'}</div>`;
  const time=(t.seconds||0)/visitors,before=p.visitors?p.seconds/p.visitors:0;
  const single=(t.single||0)/visitors,singleBefore=p.visitors?p.single/p.visitors:0;
  const items=visitorColumns(days),hours=Array.from({length:24},(_,h)=>({name:`${h}:00 – ${h+1}:00`,short:String(h),value:t.hours?.[h]||0}));
  const table=`<details class="more"><summary>${tr('Als Tabelle','As a table')}</summary><div class="table-wrap"><table class="stat-table"><thead><tr><th>${tr('Zeitraum','Period')}</th><th>${tr('Besucher','Visitors')}</th><th>${tr('Aufrufe','Views')}</th></tr></thead><tbody>${items.map(x=>`<tr><td>${esc(x.name)}</td><td>${number(x.value)}</td><td>${number(x.views)}</td></tr>`).join('')}</tbody></table></div></details>`;
  const pageRows=Object.entries(t.pages||{}).sort((a,b)=>b[1]-a[1]).map(([path,count])=>`<tr><td>${esc(pageName(path))}</td><td>${number(count)}</td><td>${number(t.entries?.[path]||0)}</td><td>${duration((t.pageSeconds?.[path]||0)/count)}</td></tr>`).join('');
  box.innerHTML=`<div class="kpis">
    ${kpi(tr('Besucher','Visitors'),number(visitors),change(visitors,p.visitors),'hot')}
    ${kpi(tr('Seitenaufrufe','Page views'),number(views),change(views,p.views))}
    ${kpi(tr('Zeit pro Besucher','Time per visitor'),duration(time),change(time,before))}
    ${kpi(tr('Nur eine Seite angesehen','Viewed only one page'),percent(single),change(single,singleBefore,true))}</div>
  ${card(state.days===1?tr('Aufrufe heute nach Uhrzeit','Views today by hour'):tr('Besucher im Zeitverlauf','Visitors over time'),state.days===1?columns(hours,tr('Aufrufe','views')):columns(items,'')+table)}
  <h2 class="section-title">${tr('Woher die Besucher kommen','Where visitors come from')}</h2>
  <div class="stat-grid">
    ${card(tr('Länder','Countries'),ranking(t.countries,code=>region('region',code)))}
    ${card(tr('Städte','Cities'),ranking(t.cities),tr('Ungefähr, nach dem Internetanschluss.','Approximate, based on the internet connection.'))}
    ${card(tr('Bundesländer & Regionen','States & regions'),ranking(t.regions))}
    ${card(tr('Quelle','Source'),ranking(t.sources,name=>name==='direct'?tr('Direkt eingegeben / unbekannt','Typed in / unknown'):name),tr('Über welche Website sie gekommen sind.','The website that led them here.'))}
    ${Object.keys(t.campaigns||{}).length?card(tr('Kampagnen','Campaigns'),ranking(t.campaigns)):''}
  </div>
  <h2 class="section-title">${tr('Was sie ansehen und tun','What they view and do')}</h2>
  <div class="stat-grid">
    <section class="card span"><header class="card-head"><div><h3>${tr('Seiten','Pages')}</h3></div></header><div class="table-wrap"><table class="stat-table"><thead><tr><th>${tr('Seite','Page')}</th><th>${tr('Aufrufe','Views')}</th><th>${tr('Als Einstieg','As first page')}</th><th>${tr('Ø Zeit','Avg. time')}</th></tr></thead><tbody>${pageRows}</tbody></table></div></section>
    ${card(tr('Aktionen','Actions'),ranking(t.events,name=>named(EVENTS,name),{base:visitors,empty:tr('Noch keine Anfragen oder Downloads.','No enquiries or downloads yet.')}),tr('Prozent der Besucher.','Percent of visitors.'))}
    ${card(tr('Meistgeklickte Knöpfe & Links','Most clicked buttons & links'),ranking(t.buttons))}
    ${card(tr('Wie weit sie scrollen','How far they scroll'),ranking(t.depth,step=>tr(`${step} % der Seite`,`${step}% of the page`),{base:views}),tr('Prozent der Seitenaufrufe.','Percent of page views.'))}
    ${state.days===1?'':card(tr('Uhrzeit','Time of day'),columns(hours,tr('Aufrufe','views')),tr('Seitenaufrufe, deutsche Zeit.','Page views, German time.'))}
  </div>
  <h2 class="section-title">${tr('Womit sie die Website öffnen','What they use')}</h2>
  <div class="stat-grid">
    ${card(tr('Geräte','Devices'),ranking(t.devices,name=>named(DEVICES,name)))}
    ${card(tr('Browser','Browsers'),ranking(t.browsers,other))}
    ${card(tr('Betriebssysteme','Operating systems'),ranking(t.systems,other))}
    ${card(tr('Sprache des Geräts','Device language'),ranking(t.languages,code=>region('language',code)))}
  </div>`;
  state.device??=Object.entries(t.devices||{}).sort((a,b)=>b[1]-a[1])[0]?.[0]||'desktop';
  renderHeat();
}

/* ---------- Heat map: the real page, without its scripts, with the clicks or the time drawn on top ---------- */
const SCREEN={desktop:[1280,800],tablet:[820,1080],phone:[390,780]};
let shownPage='';
function renderHeat(){
  $('#heatControls').innerHTML=`<label class="field"><span>${tr('Seite','Page')}</span><select id="heatPage">${PAGES.map(([path,de,en])=>`<option value="${path}"${path===state.page?' selected':''}>${tr(de,en)}</option>`).join('')}</select></label>${chips('device',DEVICES,state.device)}${chips('mode',MODES,state.mode)}`;
  const heat=data.heat[state.device],seconds=total(heat.seconds),clicks=total(heat.clicks);
  const areas=[...new Set([...Object.keys(heat.seconds),...Object.keys(heat.clicks)])].map(key=>({key,seconds:heat.seconds[key]||0,clicks:heat.clicks[key]||0}));
  const mode=state.mode==='time'?'seconds':'clicks',max=Math.max(1,...areas.map(a=>a[mode]));
  areas.sort((a,b)=>b[mode]-a[mode]);
  $('#heatTable').innerHTML=areas.length?`<h3>${mode==='clicks'?tr('Bereiche mit den meisten Klicks','Areas with the most clicks'):tr('Bereiche mit der meisten Zeit','Areas with the most time')}</h3>
    <table class="stat-table heat-table"><thead><tr><th>${tr('Bereich','Area')}</th><th>${tr('Klicks','Clicks')}</th><th>${tr('Zeit','Time')}</th></tr></thead><tbody>${areas.map(a=>`<tr><td><button class="link" type="button" data-area="${esc(a.key)}">${esc(named(AREAS,a.key))}</button><i style="--w:${a[mode]/max}"></i></td><td>${number(a.clicks)} <small>${percent(a.clicks/(clicks||1))}</small></td><td>${duration(a.seconds)} <small>${percent(a.seconds/(seconds||1))}</small></td></tr>`).join('')}</tbody></table>`
    :`<p class="empty">${tr('Für diese Seite und dieses Gerät gibt es im gewählten Zeitraum noch keine Daten.','There is no data yet for this page and device in the chosen period.')}</p>`;
  void drawPage();
}

async function drawPage(){
  const frame=$('#heatFrame'),box=$('#heatStage'),[width,height]=SCREEN[state.device];
  const scale=Math.min(1,box.clientWidth/width);
  Object.assign(frame.style,{width:width+'px',height:height+'px',transform:`scale(${scale})`,marginLeft:Math.max(0,(box.clientWidth-width*scale)/2)+'px'});
  box.style.height=height*scale+'px';
  if(shownPage!==state.page){
    const path=shownPage=state.page;
    const response=await fetch(path).catch(()=>null);
    if(path!==state.page)return;
    if(!response?.ok){shownPage='';return}
    const page=new DOMParser().parseFromString(await response.text(),'text/html');
    page.querySelectorAll('script,noscript,audio,video[autoplay]').forEach(x=>x.remove());
    page.querySelectorAll('[loading=lazy]').forEach(x=>x.removeAttribute('loading'));
    page.head.insertAdjacentHTML('afterbegin',`<base href="${esc(new URL(path,location.origin).href)}">`);
    page.head.insertAdjacentHTML('beforeend',`<style>html{scroll-behavior:auto!important}*,*::before,*::after{animation:none!important;transition:none!important}a,button,input,select,textarea,summary,label{pointer-events:none!important}
#heat{position:absolute;left:0;top:0;width:100%;overflow:clip;z-index:2147483000;pointer-events:none;background:#01153a59}
#heat i{position:absolute;border-radius:50%;transform:translate(-50%,-50%);background:radial-gradient(circle,#ff5a1f 0,#ff5a1fb3 35%,#ff5a1f00 70%)}
#heat section{all:unset;position:absolute;box-sizing:border-box;border-top:2px solid #ffffffb3}
#heat b{position:sticky;top:12px;display:inline-block;margin:12px;padding:8px 14px;background:#01153a;color:#fff;font:600 18px/1.3 'DM Sans',sans-serif}</style>`);
    await new Promise(done=>{frame.onload=done;frame.srcdoc='<!doctype html>'+page.documentElement.outerHTML});
    if(path!==state.page)return;
    await frame.contentDocument.fonts?.ready;
  }
  drawHeat();
}

const areaBox=(doc,key)=>{
  const el=key==='mast'?doc.querySelector('.mast'):doc.getElementById(key)||doc.querySelector(`#main > section.${CSS.escape(key)}, footer.${CSS.escape(key)}`);
  if(!el||el.matches('dialog'))return null;
  const box=el.getBoundingClientRect(),view=doc.defaultView;
  return {left:box.left+view.scrollX,top:box.top+view.scrollY,width:box.width,height:box.height};
};
function drawHeat(){
  const doc=$('#heatFrame').contentDocument;if(!doc?.body)return;
  doc.getElementById('heat')?.remove();
  const layer=doc.createElement('div'),heat=data.heat[state.device];layer.id='heat';layer.style.height=doc.documentElement.scrollHeight+'px';
  if(state.mode==='clicks'){
    const points=Object.entries(heat.points),max=Math.max(1,...points.map(p=>p[1])),boxes={},size=state.device==='phone'?84:120;
    for(const [key,count] of points.sort((a,b)=>a[1]-b[1])){
      const [area,x,y]=key.split(':'),box=boxes[area]??=areaBox(doc,area)||{};
      if(!box.width)continue;
      const dot=doc.createElement('i'),strength=Math.sqrt(count/max);
      Object.assign(dot.style,{left:box.left+(+x+.5)/20*box.width+'px',top:box.top+(+y+.5)/40*box.height+'px',width:size*(.6+.4*strength)+'px',height:size*(.6+.4*strength)+'px',opacity:.3+.7*strength});
      layer.append(dot);
    }
  }else{
    const all=total(heat.seconds)||1,max=Math.max(1,...Object.values(heat.seconds));
    for(const [key,value] of Object.entries(heat.seconds)){
      const box=areaBox(doc,key);if(!box)continue;
      const part=doc.createElement('section'),label=doc.createElement('b');
      label.textContent=`${named(AREAS,key)} · ${percent(value/all)} · ${duration(value)}`;
      Object.assign(part.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px',background:`rgba(255,90,31,${.05+.6*value/max})`});
      part.append(label);layer.append(part);
    }
  }
  doc.body.append(layer);
}
function showArea(key){
  const frame=$('#heatFrame'),box=areaBox(frame.contentDocument,key);
  if(box)frame.contentWindow.scrollTo(0,Math.max(0,box.top-20));
  if(innerWidth<900)$('#heatStage').scrollIntoView({block:'center'});
}

/* ---------- Loading and controls ---------- */
async function load(){
  const id=++turn,{site,days,page}=state;
  view.setAttribute('aria-busy','true');
  const {data:result,error}=await retryRead(()=>db.functions.invoke('statistics',{body:{site,days,page}}));
  if(id!==turn)return;
  view.removeAttribute('aria-busy');
  $('#statError').classList.toggle('hidden',!error&&!!result);
  if(error||!result){$('#statError').textContent=tr('Die Statistik konnte nicht geladen werden. Bitte versuchen Sie es noch einmal.','The statistics could not be loaded. Please try again.');return}
  data=result;render();
}
const isOpen=()=>view.classList.contains('active');

const OWN='frankiflow-no-statistics',own=$('#statOwn');
own.checked=localStorage.getItem(OWN)==='1';
own.addEventListener('change',()=>{if(own.checked)localStorage.setItem(OWN,'1');else localStorage.removeItem(OWN)});

view.addEventListener('click',event=>{
  const chip=event.target.closest('[data-set]'),area=event.target.closest('[data-area]');
  if(area)return showArea(area.dataset.area);
  if(event.target.closest('#statReload'))return void load();
  if(!chip)return;
  const {set,value}=chip.dataset;state[set]=set==='days'?Number(value):value;
  if(set==='device'||set==='mode'){renderHeat();$(`[data-set=${set}][data-value="${value}"]`).focus();return}
  for(const x of chip.parentElement.children)x.setAttribute('aria-pressed',String(x===chip));
  void load();
});
view.addEventListener('change',event=>{if(event.target.id==='heatPage'){state.page=event.target.value;void load()}});
addEventListener('resize',()=>{if(data&&isOpen()&&!$('#statHeat').hidden)void drawPage()});
addEventListener('frankiflow:language',()=>{if(data&&isOpen())render()});

void ready.then(()=>{
  // Loaded when the panel is opened, so the numbers are always fresh.
  new MutationObserver(()=>{if(isOpen())void load()}).observe(view,{attributeFilter:['class']});
  if(isOpen())void load();
});
