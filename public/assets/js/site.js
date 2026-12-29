(()=>{'use strict';
const $=(s,p=document)=>p.querySelector(s),$$=(s,p=document)=>[...p.querySelectorAll(s)];
const site=$('#site'),curtainBox=$('#arrival'),dialog=$('#panel'),motionPref=matchMedia('(prefers-reduced-motion: reduce)');
let en=document.documentElement.lang==='en';const t=(d,e)=>en?e:d;
let MAIL='info@frankiflow.de',WA='https://wa.link/9knp7y';
const esc=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const actions={},EASE='cubic-bezier(.2,.7,.15,1)';

/* ---------- Dialog ---------- */
function modal(title,html){
 dialog.innerHTML=`<div class="panelHead"><h2 id="modalHeading">${title}</h2><button type="button" data-action="close" aria-label="${t('Schließen','Close')}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg></button></div>${html}`;
 if(!dialog.open){dialog.showModal();if(!motionPref.matches)dialog.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:240,easing:EASE})}dialog.scrollTop=0;
}
actions.close=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
actions.menu=()=>modal(t('Menü','Menu'),`<nav class="panelmenu">${$('.mast nav').innerHTML}<a class="cta wa" href="${WA}" target="_blank" rel="noopener">WhatsApp</a></nav>`);
const PEXELS=[7078884,6197111,6200808,7688074,6794925,1571460,271624,9462142,17356783,32967976,9462157,6196223,32356135,36684790,10101095];
actions.credit=()=>modal(t('Bildnachweise','Photo credits'),`<p><a href="https://commons.wikimedia.org/wiki/File:Frankfurt_am_Main,_2024-04_CN-01.jpg" target="_blank" rel="noopener">Frankfurt am Main, 2024-04 CN-01</a><br>© Steffen Schmitz (Carschten) / Wikimedia Commons / <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a></p><p>${t('Für die Anzeige zugeschnitten und mit einem Farbverlauf überlagert.','Displayed with a responsive crop and gradient overlay.')}</p><p>${t('Weitere Fotos: Pexels','Other photos: Pexels')} ${PEXELS.map(n=>`<a href="https://www.pexels.com/photo/${n}/" target="_blank" rel="noopener">${n}</a>`).join(', ')} · <a href="https://unsplash.com/photos/3ywuUrg-qng" target="_blank" rel="noopener">Unsplash</a></p>`);
actions.language=()=>go(document.body.dataset.alt+location.hash,{keep:true});
document.addEventListener('click',e=>{const b=e.target.closest('button[data-action]');if(b)actions[b.dataset.action]?.(b)});

/* ---------- Opening (from Final.html) ---------- */
function setPhotoMotion(){
 const el=$('.cine img'),area=$('.opening');if(!el)return;
 area.onpointermove=e=>{
  if(e.pointerType!=='mouse'||motionPref.matches||activeIntro||dialog.open)return;
  const box=area.getBoundingClientRect(),x=(.5-(e.clientX-box.left)/box.width)*18,y=(.5-(e.clientY-box.top)/box.height)*12;
  el.style.transform=`translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
 };
 area.onpointerleave=()=>el.style.transform='';
}
let entrance,emergency,activeIntro=false;
function dismissIntro(){
 clearTimeout(emergency);
 if(entrance)entrance.kill();
 entrance=null;
 syncMusic();
 const inside=curtainBox.contains(document.activeElement);
 curtainBox.hidden=true;curtainBox.replaceChildren();site.inert=false;activeIntro=false;
 if(inside)$('.mast .brand').focus({preventScroll:true});
 onScroll();
}
// The music is always on and starts with the opening. Browsers that keep a page silent until the visitor's first click,
// tap or key press let it join at that moment, in step with the animation.
let ctx,source,master,musicTrack,loading,wanted=false,startedAt=0,sourceOffset=0;
const bedStart=6.3,trackLength=5212800/96000;
function audioReady(){
 if(!ctx){ctx=new AudioContext();master=ctx.createGain();master.connect(ctx.destination)}
 loading??=fetch('/assets/score.mp3').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).then(b=>ctx.decodeAudioData(b)).then(b=>{
  musicTrack=b;if(wanted)playFrom(introTime());
 }).catch(e=>console.warn('Music unavailable',e));
}
const introTime=()=>activeIntro&&entrance&&!motionPref.matches?Math.min(bedStart,entrance.time()/entrance.timeScale()):bedStart;
function changeGain(target){
 const g=master.gain,time=ctx.currentTime;
 g.cancelScheduledValues(time);g.setValueAtTime(g.value,time);g.linearRampToValueAtTime(target,time+.07);
}
function playFrom(offset){
 wanted=true;
 try{
  audioReady();
  if(!musicTrack){if(ctx.state!=='running')ctx.resume().catch(()=>{});return}
  if(source){source.stop();source.disconnect()}
  const s=source=ctx.createBufferSource();
  // The file repeats the loop's first moments at its end, so the loop stays seamless whatever delay the decoder adds.
  s.buffer=musicTrack;s.loop=true;s.loopStart=bedStart+.15;s.loopEnd=trackLength+.15;
  s.connect(master);master.gain.cancelScheduledValues(ctx.currentTime);master.gain.value=0;changeGain(1);
  sourceOffset=offset;startedAt=ctx.currentTime;s.start(startedAt,offset);
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
 }catch(e){console.warn('Music unavailable',e)}
}
function syncMusic(){
 if(!source)return;const early=sourceOffset+ctx.currentTime-startedAt;
 if(early<bedStart-.12)playFrom(bedStart);
}
function ensureSound(e){
 if(!ctx||ctx.state==='closed'||document.hidden)return;
 if(!curtainBox.hidden&&!activeIntro)return;
 if(e.type==='keydown'&&(e.repeat||e.metaKey||e.altKey||e.ctrlKey))return;
 if(ctx.state==='running'&&source)return;
 if(activeIntro&&entrance&&!motionPref.matches)playFrom(introTime());
 else if(!source||sourceOffset<bedStart&&ctx.currentTime-startedAt<bedStart-sourceOffset)playFrom(bedStart);
 else ctx.resume().catch(()=>{});
}
for(const event of ['pointerdown','pointerup','click','touchend','keydown','pageshow','focus'])window.addEventListener(event,ensureSound,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(ctx?.state==='running')ctx.suspend()}else if(ctx&&source)ctx.resume().catch(()=>{})});
function beginIntro(){
 if(activeIntro)return;
 activeIntro=true;
 playFrom(motionPref.matches?bedStart:0);
 const count={value:0},out=$('#arrival output'),reduce=motionPref.matches;
 const tl=entrance=gsap.timeline({onComplete:dismissIntro});
 if(!reduce)tl.timeScale(1/1.125);emergency=setTimeout(dismissIntro,9200);
 if(!reduce){
 tl.fromTo('.frameSet i',{scale:1.12},{scaleX:i=>.92-.08*i,scaleY:i=>.80-.08*i,duration:1.55,stagger:.19,ease:'power3.out'},0)
 .fromTo('.wing img',{scale:1.24},{scale:1.02,duration:4.84,ease:'sine.inOut'},0)
 .fromTo('.sigil .faint',{opacity:.92},{opacity:.15,duration:.26},0)
 .fromTo('.sigil .slice',{y:15,opacity:0},{y:0,opacity:.63,stagger:{each:.12,from:'center'},duration:.9,ease:'power3.out'},.05)
 .to('.sigil .flood',{clipPath:'inset(0% 0 0 0)',duration:3.34,ease:'power2.inOut'},.32)
 .fromTo('.sigil svg',{opacity:0,scale:0,rotation:0},{keyframes:[{opacity:1,scale:1,rotation:90,duration:.6},{opacity:0,scale:.38,rotation:180,duration:1.05}],stagger:.27},1.58);
 }else gsap.set('.sigil .faint',{opacity:1});
 tl.to(count,{value:100,duration:reduce?1:3.74,ease:'power1.inOut',onUpdate(){out.value=Math.round(count.value)+' %'}},0)
 .to('.trackline i',{scaleX:1,duration:reduce?1:3.74,ease:'power1.inOut'},0)
 .to('#arrival .core,#arrival .scope,.frameSet',{opacity:0,scale:reduce?1:1.035,duration:.46},reduce?1.05:4.12);
 if(reduce)tl.to('.wing',{opacity:0,duration:.15},1.26);
 else tl.to('.wing',{yPercent:i=>i===0?-51:51,ease:'power3.inOut',duration:1.42},4.18);
}
const pause=ms=>new Promise(r=>setTimeout(r,ms));
// Starts the opening by itself once its own pictures, font and music are ready, without waiting for the rest of the page; a slow connection holds it back for four seconds at most.
async function openCurtain(){
 const mine=curtainBox.firstElementChild,current=()=>!curtainBox.hidden&&curtainBox.firstElementChild===mine&&!activeIntro;
 if(window.AudioContext)try{audioReady();if(ctx.state!=='running')ctx.resume().catch(()=>{})}catch(e){console.warn('Music unavailable',e)}
 const pictures=$$('img',curtainBox).map(i=>i.decode().catch(()=>{}));
 await Promise.race([Promise.all([document.fonts?.load('16px dm-sans').catch(()=>{}),loading,...pictures]),pause(4000)]);
 if(current())beginIntro();
}
function displayIntro(){
 activeIntro=false;
 site.inert=true;curtainBox.hidden=false;
 const wing='<div class="wing"><img src="/assets/img/stairs-1650.webp" srcset="/assets/img/stairs-900.webp 900w,/assets/img/stairs-1650.webp 1650w" sizes="100vw" alt=""></div>';
 const mark='<img src="/assets/img/gmark.webp" alt="">';
 const slices=Array.from({length:9},(_,i)=>`<div class="slice" style="clip-path:inset(0 ${(8-i)*100/9}% 0 ${i*100/9}%)">${mark}</div>`).join('');
 const gleam=[[90,10],[2,62],[92,92],[9,9]].map(([x,y])=>`<svg viewBox="0 0 20 20" aria-hidden="true" style="left:${x}%;top:${y}%"><path fill="currentColor" d="M10 0Q11 9 20 10Q11 11 10 20Q9 11 0 10Q9 9 10 0"/></svg>`).join('');
 curtainBox.innerHTML=`${wing}${wing}
 <div class="frameSet" aria-hidden="true"><i></i><i></i><i></i></div>
 <div class="core"><div class="sigil"><img class="faint" style="opacity:1" src="/assets/img/gmark.webp" alt="">${slices}<img class="flood" src="/assets/img/gmark.webp" alt="">${gleam}</div>
 <img class="logotype" src="/assets/img/word.webp" alt="FrankiFlow">
 <div class="progress"><output aria-live="off">0 %</output><div class="trackline"><i></i></div></div></div>
 <div class="scope"><span>Frankfurt am Main</span><i></i><span>${t('Nürnberg','Nuremberg')}</span></div>`;
 document.documentElement.classList.remove('will-intro');
 if(!motionPref.matches)gsap.from('#arrival .core',{opacity:.55,y:9,duration:.42,clearProps:'transform,opacity'});
 openCurtain();
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!curtainBox.hidden)dismissIntro()});
motionPref.addEventListener('change',()=>{const c=$('.cine img');if(c)c.style.transform='';release();if(!curtainBox.hidden)dismissIntro();onScroll()});

/* ---------- Scroll scenes ---------- */
let bar,scenes=[],cleanup=[],waiting=[],ticking=false;
// What enters on scroll besides the headings (data-rise in the markup). Calculator, enquiry form and navigation are left out on purpose.
const REVEAL='.serv .head p,.pans,.teas>div>p,.about .row,.areatxt>p,.faq>div>p,.qs details,.tasks>p,.tgrid>div,.prose aside,.others a,.galgrid figure',MASK='.others a,.galgrid figure';
// Safe to call again when the admin area has added content.
function stage(){const fresh=$$(REVEAL,site).filter(el=>!el.hasAttribute('data-in'));fresh.forEach(el=>el.setAttribute('data-in',el.matches(MASK)?'mask':''));waiting.push(...fresh)}
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const travel=el=>{const r=el.getBoundingClientRect();return clamp(-r.top/Math.max(1,r.height-innerHeight))};
function onScroll(){
 if(ticking)return;ticking=true;
 requestAnimationFrame(()=>{ticking=false;if(!site.isConnected)return;
  const open=$('.opening');if(bar&&open){const show=open.getBoundingClientRect().bottom<80;if(bar.inert===show){bar.inert=!show;bar.classList.toggle('in',show)}}
  for(const s of scenes)s();
 });
}
addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);
const on=(el,...a)=>el?.addEventListener(...a);
function watch(els,cb,opt){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)cb(e.target,io)}),opt);els.forEach(e=>io.observe(e));cleanup.push(()=>io.disconnect())}

function mount(){
 cleanup.forEach(f=>f());cleanup=[];scenes=[];
 bar=$('.opening .mast').cloneNode(true);bar.classList.add('bar');bar.inert=true;site.append(bar);
 setPhotoMotion();
 waiting=$$('[data-rise]');stage();
 // Whatever arrives in the same frame follows one after the other; what is already above the window appears at once.
 scenes.push(()=>{let n=0;waiting=waiting.filter(el=>{if(!el.isConnected)return false;const r=el.getBoundingClientRect();if(r.top>innerHeight*.88)return true;if(r.bottom>0&&n<6)el.style.transitionDelay=n++*70+'ms';el.classList.add('up')})});
 // Depth: the opening photo and the enquiry photo move more slowly than the page.
 const back=$('.cine')||$('.subpic'),deep=$$('.askcopy>img');
 scenes.push(()=>{const off=motionPref.matches;
  if(back)back.style.transform=off||scrollY<=0?'':`translate3d(0,${(Math.min(scrollY,innerHeight*1.2)*.2).toFixed(1)}px,0)`;
  deep.forEach(m=>{const r=m.parentElement.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;m.style.transform=off?'':`translate3d(0,${(clamp((r.top+r.height/2-innerHeight/2)/innerHeight,-1,1)*-6).toFixed(2)}%,0)`})});
 // Seams: a line passes along the upper edge of a section while that edge crosses the window, like the blade further up.
 const seams=$$('main>section:not(.opening,.seq,.wipe,.ask,.kalk,.legal)');
 scenes.push(()=>seams.forEach(s=>{const p=motionPref.matches?0:clamp(1-s.getBoundingClientRect().top/innerHeight);if(s.seam===p)return;s.seam=p;s.style.setProperty('--a',clamp((p-.45)/.55).toFixed(3));s.style.setProperty('--b',clamp(p/.55).toFixed(3))}));

 const seq=$('.seq');if(seq){
  const shots=$$('.shot',seq),lines=$$('.line',seq),ticks=$$('.ticks i',seq);
  scenes.push(()=>{const p=travel(seq)*2.7,cur=Math.min(2,Math.floor(p+.35));
   shots.forEach((s,i)=>{const v=i?clamp((p-i+.62)/.62):1;s.style.clipPath=i?`inset(${(1-v)*100}% 0 0 0)`:'';s.firstElementChild.style.transform=motionPref.matches?'':`scale(${1.14-.14*clamp((p-i+.62)/1.6)})`});
   lines.forEach((l,i)=>l.classList.toggle('on',i===cur));ticks.forEach((l,i)=>l.style.setProperty('--p',clamp(p-i+.3)))});
 }
 const pans=$$('.pan');
 const openPan=p=>pans.forEach(x=>{const o=x===p;x.classList.toggle('on',o);$('button',x).setAttribute('aria-expanded',o);$('.pbody',x).inert=!o});
 pans.forEach(p=>{$('.pbody',p).inert=!p.classList.contains('on');on(p,'click',e=>{if(!e.target.closest('a'))openPan(p)});on(p,'pointerenter',e=>{if(e.pointerType==='mouse'&&innerWidth>980)openPan(p)})});

 const wipe=$('.wipe');if(wipe){
  const range=$('input',wipe);let held=false;
  const set=v=>{wipe.style.setProperty('--x',v+'%');range.setAttribute('aria-valuetext',Math.round(v)+' %')};
  on(range,'input',()=>{held=true;set(+range.value)});
  // With a mouse the blade can also be pulled across the picture itself.
  const glass=$('.stage',wipe),pull=e=>{const b=glass.getBoundingClientRect(),v=clamp((e.clientX-b.left)/b.width)*100;held=true;range.value=v;set(v)};
  on(glass,'pointerdown',e=>{if(e.pointerType!=='mouse'||e.button||e.target===range)return;e.preventDefault();glass.setPointerCapture(e.pointerId);pull(e)});
  on(glass,'pointermove',e=>{if(glass.hasPointerCapture(e.pointerId))pull(e)});
  scenes.push(()=>{const p=travel(wipe);if(p===0||p===1)held=false;if(!held){const v=clamp((p-.08)/.74)*100;range.value=v;set(v)}});
 }
 watch($$('.nums dd'),(el,io)=>{el.classList.add('in');io.unobserve(el)},{threshold:.5});

 const steps=$$('.proc li'),pics=$$('.procpic img');if(steps.length)scenes.push(()=>{
  const mid=innerHeight*(innerWidth>980?.52:.72);let cur=0;steps.forEach((s,i)=>{if(s.getBoundingClientRect().top<mid)cur=i});
  steps.forEach((s,i)=>s.classList.toggle('on',i===cur));pics.forEach((m,i)=>m.classList.toggle('on',i===cur))});

 const rows=$$('.row');rows.forEach(r=>on($('button',r),'click',()=>{const o=!r.classList.contains('on');rows.forEach(x=>{const y=o&&x===r;x.classList.toggle('on',y);$('button',x).setAttribute('aria-expanded',y);$('.rbody',x).inert=!y})}));

 watch($$('.mapbox,.giant'),(el,io)=>{el.classList.add('in');io.unobserve(el)},{threshold:.3});
 on($('#plz'),'submit',e=>{e.preventDefault();const v=$('#plzIn').value.trim(),o=$('#plzOut');
  if(!/^\d{5}$/.test(v)){o.textContent=t('Bitte geben Sie eine fünfstellige Postleitzahl ein.','Please enter a five-digit postcode.');return}
  const f=/^(60|61|63|65)/.test(v),n=/^(90|91)/.test(v),core=/^(60[2-5]|659[2-3])/.test(v)||/^904/.test(v);
  o.innerHTML=(f||n?(core?t(`Ja. ${f?'Frankfurt am Main':'Nürnberg'} gehört zu unserem Einsatzgebiet.`,`Yes. ${f?'Frankfurt am Main':'Nuremberg'} is in our service area.`):t(`Das liegt im Raum ${f?'Frankfurt':'Nürnberg'}. Im Umland arbeiten wir nach Absprache.`,`That is in the ${f?'Frankfurt':'Nuremberg'} region. We cover the surrounding area by arrangement.`)):t('Das liegt außerhalb unseres üblichen Gebiets. Fragen Sie uns gerne persönlich.','That is outside our usual area. Feel free to ask us.'))+` <a href="#kontakt">${t('Anfrage senden','Send an enquiry')} ↗</a>`;
  if(!motionPref.matches)o.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:320,easing:EASE});
  const p=$('#quoteForm [name=postcode]');if(p)p.value=v});

 on($('#quoteForm'),'submit',sendEnquiry);
 const want=new URLSearchParams(location.search).get('service');choose(want);
 const lang=en?'en':'de';
 if($('#calc')){const el=$('#calc');import('/assets/js/calculator.js').then(m=>{if(el.isConnected){const off=m.page(lang,want,requestVisit);if(off)cleanup.push(off)}})}
 if($('#teaser')){const el=$('#teaser');watch([el],(x,io)=>{io.disconnect();import('/assets/js/calculator.js').then(m=>el.isConnected&&m.teaser(lang))},{rootMargin:'900px'})}
 adminSettings();
 onScroll();
}
/* Texts, contact data and visibility from the admin area */
let settings;
async function adminSettings(fresh){
 try{settings??=await import('/assets/js/settings.js');if(fresh)settings.refresh();const contact=await settings.applySettings(en);stage();if(contact){MAIL=contact.mail;WA=contact.wa}onScroll()}catch(e){console.warn('Admin settings unavailable',e)}
}
import('/assets/on-return.js').then(m=>m.onReturn(()=>adminSettings(true)));
function choose(key){const s=$('#quoteForm [name=service_key]');if(s&&key&&[...s.options].some(o=>o.value===key))s.value=key}

/* ---------- Enquiries ---------- */
function valid(form,notice){
 const bad=[...form.elements].filter(e=>e.willValidate&&!e.checkValidity());[...form.elements].forEach(e=>e.removeAttribute?.('aria-invalid'));
 if(!bad.length)return true;bad.forEach(e=>e.setAttribute('aria-invalid','true'));
 const f=bad[0];say(notice,f.type==='checkbox'?t('Bitte stimmen Sie der Datenschutzerklärung zu.','Please accept the privacy policy.'):f.type==='email'?t('Bitte geben Sie eine gültige E-Mail-Adresse ein.','Please enter a valid email address.'):t('Bitte füllen Sie die markierten Felder aus.','Please fill in the marked fields.'),'error');f.focus();return false;
}
function say(n,html,kind=''){n.hidden=false;n.className='wide notice '+kind;n.innerHTML=html}
const mailLink=()=>`<a href="mailto:${esc(MAIL)}">${esc(MAIL)}</a>`;
async function deliver(row,mail){
 const id=crypto.randomUUID(),{publicInsert}=await import('/assets/public-rest.js');
 const saved=await publicInsert('frankiflow_quote_requests',{id,...row,privacy_accepted:true,status:'new'}).then(r=>r.ok,()=>false);if(!saved)return 'unsaved';
 const post=b=>fetch('/.netlify/functions/frankiflow-email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({quote_request_id:id,customer_email:row.customer_email,language:en?'en':'de',...b})}).then(r=>{if(!r.ok)throw Error('Email '+r.status)});
 const [admin,customer]=await Promise.allSettled([post({event_type:'admin_enquiry',...mail}),post({event_type:'enquiry_received',...(mail.source?{source:mail.source}:{})})]);
 if(customer.status==='rejected')console.warn('Customer confirmation failed',customer.reason);
 return admin.status==='rejected'?'unmailed':'ok';
}
const outcome=(n,r,ok)=>r==='ok'?say(n,ok,'success'):say(n,r==='unsaved'?t(`Die Online-Anfrage konnte nicht gesendet werden. Schreiben Sie uns bitte direkt an ${mailLink()}.`,`The online enquiry could not be sent. Please email us directly at ${mailLink()}.`):t(`Ihre Anfrage wurde gespeichert, aber die E-Mail an FrankiFlow konnte nicht versendet werden. Bitte schreiben Sie uns zusätzlich an ${mailLink()}.`,`Your enquiry was saved, but the notification email to FrankiFlow could not be sent. Please also email ${mailLink()}.`),'error');
async function submit(form,notice,row,mail,ok){
 const b=$('button[type=submit]',form),old=b.innerHTML;b.disabled=true;b.textContent=t('Wird gesendet …','Sending …');
 try{const r=await deliver(row,mail);outcome(notice,r,ok);if(r==='ok'){form.reset();window.frankiflowAnalytics?.capture('enquiry_submitted',{source:mail.source||'calculator',service_key:row.service_key,language:en?'en':'de'})}}catch(e){console.error(e);outcome(notice,'unsaved')}
 b.disabled=false;b.innerHTML=old;
}
function sendEnquiry(e){
 e.preventDefault();const f=e.target,n=$('#quoteNotice');if(!valid(f,n))return;const d=Object.fromEntries(new FormData(f)),g=k=>(d[k]||'').trim();
 submit(f,n,{service_key:g('service_key')||'general',frequency_key:null,area_sqm:null,contract_months:null,window_sqm:0,equipment_by_frankiflow:false,deep_cleaning:false,estimated_monthly:null,customer_name:g('customer_name'),customer_email:g('customer_email'),customer_phone:g('customer_phone'),postcode:g('postcode'),company_name:g('company_name'),message:g('message')},{source:'website'},
  t('Vielen Dank! Ihre Anfrage ist eingegangen. Eine Bestätigung wurde per E-Mail gesendet. Wir melden uns so schnell wie möglich persönlich bei Ihnen.','Thank you! We received your enquiry. A confirmation was sent by email and we will contact you personally as soon as possible.'));
}
function requestVisit(q){
 modal(t('Besichtigung & genaues Angebot anfragen','Request site visit & final quotation'),`<p>${t('Senden Sie Ihre aktuelle Kostenschätzung und Kontaktdaten an FrankiFlow. Wir stimmen anschließend einen Vor-Ort-Termin ab und erstellen das genaue Angebot nach Prüfung und Vermessung des Objekts.','Send your current estimate and contact details to FrankiFlow. We will arrange an on-site visit and prepare the final quotation after the property has been checked and measured.')}</p>
 <p class="qsum" id="requestQuoteSummary"><strong>${esc(q.label)}</strong> · ${q.visit} / ${t('Termin','visit')}${q.month?` · ${q.month} / ${t('Monat','month')}`:''}${q.first?` · ${q.once?t('Als Neukunde','As a new customer'):t('1. Monat','1st month')}: ${q.first}`:''}</p>
 <form id="visitForm" novalidate><label>Name *<input id="requestName" name="name" autocomplete="name" required value="${esc(q.name)}"></label><label>${t('E-Mail','Email')} *<input id="requestEmail" type="email" name="email" autocomplete="email" required value="${esc(q.email)}"></label><label class="wide">${t('Telefon','Phone')}<input id="requestPhone" type="tel" name="phone" autocomplete="tel" value="${esc(q.phone)}"></label><label class="wide">${t('Nachricht / Hinweise','Message / notes')}<textarea id="requestMessage" name="message" rows="3"></textarea></label>
 <div class="wide check"><input type="checkbox" id="requestPrivacy" required><label for="requestPrivacy">${t('Ich stimme der Verarbeitung meiner Angaben zur Bearbeitung dieser Angebotsanfrage zu.','I agree that my details may be processed to handle this quotation enquiry.')} *</label></div><div class="wide notice" id="requestNotice" role="status" hidden></div><button class="cta wide" id="submitServiceRequest" type="submit">${t('Besichtigung anfragen','Request site visit')}</button></form>`);
 $('#visitForm').addEventListener('submit',e=>{e.preventDefault();const f=e.target,n=$('#requestNotice');if(!valid(f,n))return;const g=k=>f.elements[k].value.trim();
  submit(f,n,{...q.row,customer_name:g('name'),customer_email:g('email').toLowerCase(),customer_phone:g('phone'),postcode:'',company_name:q.company,message:g('message')},{attach_quote:true,quote_snapshot:q.snapshot},
   t('Gesendet. FrankiFlow hat Ihre Kostenschätzung und Kontaktdaten erhalten. Wir melden uns zur Abstimmung des Vor-Ort-Termins.','Sent. FrankiFlow received your estimate and contact details. We will contact you to arrange the on-site visit.'))});
}

/* ---------- Page changes without a reload, so the music keeps playing ---------- */
history.scrollRestoration='manual';
let shown=location.pathname,turn=0;
const smooth=()=>motionPref.matches?'auto':'smooth';
function toHash(hash,behavior=smooth()){
 const el=hash.length>1&&document.getElementById(decodeURIComponent(hash.slice(1)));if(!el)return false;
 const top=el.id==='start'?0:el.getBoundingClientRect().top+scrollY-(bar?70:0);scrollTo({top,behavior});
 if(el.id!=='start'){el.tabIndex=-1;el.focus({preventScroll:true})}return true;
}
const keepPlace=()=>history.replaceState({y:scrollY},'');
// A page is fetched as soon as a visitor points at or touches its link, so the change itself only lasts as long as the veil.
const pages=new Map();
function fetchPage(url){
 const k=url.pathname+url.search;
 if(!pages.has(k)){pages.set(k,fetch(k).then(r=>{if(!r.ok)throw Error(r.status);return r.text()}));pages.get(k).catch(()=>pages.delete(k));setTimeout(()=>pages.delete(k),30000)}
 return pages.get(k);
}
const inSite=a=>a&&!a.target&&a.origin===location.origin&&!a.hasAttribute('download');
let intent;
document.addEventListener('pointerover',e=>{const a=e.target.closest?.('a[href]');clearTimeout(intent);if(inSite(a)&&a.pathname!==location.pathname)intent=setTimeout(()=>fetchPage(new URL(a.href)),90)},{passive:true});
// The heading of the new page rises while the veil lifts.
function arrive(){
 if(motionPref.matches)return;
 const lines=$$('.opening h1 b'),up=[{opacity:0,transform:'translateY(22px)'},{opacity:1,transform:'none'}],o={duration:900,delay:140,easing:EASE,fill:'backwards'};
 lines.forEach((b,i)=>b.animate([{transform:'translateY(108%)'},{transform:'none'}],{...o,delay:140+i*90}));
 if(!lines.length)$('.opening h1')?.animate(up,o);
 $$('.opening .intro,.opening .actions').forEach((el,i)=>el.animate(up,{...o,duration:700,delay:300+i*90}));
}
async function go(href,{keep=false,pop=false,y=0}={}){
 const url=new URL(href,location.href),id=++turn;if(!pop)keepPlace();
 const veil=motionPref.matches||keep?null:document.body.appendChild(Object.assign(document.createElement('div'),{className:'veil'}));
 try{
  const [html]=await Promise.all([fetchPage(url),veil&&veil.animate([{transform:'translateY(100%)'},{transform:'none'}],{duration:380,easing:'cubic-bezier(.7,0,.2,1)',fill:'forwards'}).finished]);
  if(id!==turn)return veil?.remove();
  const next=new DOMParser().parseFromString(html,'text/html'),place=scrollY;
  if(dialog.open)dialog.close();
  document.documentElement.lang=next.documentElement.lang;en=next.documentElement.lang==='en';document.title=next.title;
  Object.assign(document.body.dataset,{page:next.body.dataset.page,alt:next.body.dataset.alt});
  const meta='link[rel=canonical],link[rel=alternate],meta[name=description],meta[name=robots],meta[property],script[type="application/ld+json"]';
  $$(meta,document.head).forEach(n=>n.remove());document.head.append(...$$(meta,next.head));$('.skip').textContent=$('.skip',next).textContent;
  site.innerHTML=$('#site',next).innerHTML;
  if(!pop)history.pushState({y:0},'',url);shown=url.pathname;mount();
  if(keep){scrollTo(0,place);$('.opening .langs [aria-pressed=true]').focus({preventScroll:true});if(!motionPref.matches)$('main').animate([{opacity:.35},{opacity:1}],{duration:280,easing:'ease-out'})}
  else if(pop)scrollTo(0,y);
  else if(!toHash(url.hash,'auto')){scrollTo(0,0);const h=$('h1');h.tabIndex=-1;h.focus({preventScroll:true})}
  onScroll();
  if(veil)arrive();
  if(veil)veil.animate([{transform:'none'},{transform:'translateY(-100%)'}],{duration:480,easing:'cubic-bezier(.7,0,.2,1)',fill:'forwards'}).finished.then(()=>veil.remove());
 }catch(e){location.href=url.href}
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href]');if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!inSite(a))return;
 if(dialog.contains(a)&&dialog.open)dialog.close();
 if(a.pathname===location.pathname){if(a.hash||a.pathname){e.preventDefault();choose(new URLSearchParams(a.search).get('service'));keepPlace();if(a.hash&&a.hash!==location.hash)history.pushState({y:0},'',a.hash==='#start'?location.pathname:a.hash);if(!a.hash||!toHash(a.hash))scrollTo({top:0,behavior:smooth()})}return}
 e.preventDefault();go(a.href);
});
addEventListener('popstate',e=>{const y=e.state?.y||0;if(location.pathname!==shown)go(location.href,{pop:true,y});else if(e.state)scrollTo(0,y);else toHash(location.hash,'auto')});
addEventListener('pagehide',keepPlace);

/* ---------- Cursor: a button leans a few pixels towards the mouse. Never on touch, never with reduced motion. ---------- */
const mouse=matchMedia('(hover:hover) and (pointer:fine)');let pulled,lean=[0,0];
function release(){if(pulled)pulled.style.translate='';pulled=null;lean=[0,0]}
document.addEventListener('pointermove',e=>{
 const b=e.pointerType==='mouse'&&mouse.matches&&!motionPref.matches&&!activeIntro?e.target.closest?.('.cta:not(:disabled)'):null;
 if(b!==pulled)release();if(!b)return;
 const r=b.getBoundingClientRect(),x=clamp((e.clientX-(r.left-lean[0]+r.width/2))/(r.width/2),-1,1)*5,y=clamp((e.clientY-(r.top-lean[1]+r.height/2))/(r.height/2),-1,1)*4;
 pulled=b;lean=[x,y];b.style.translate=`${x.toFixed(1)}px ${y.toFixed(1)}px`;
},{passive:true});
document.documentElement.addEventListener('pointerleave',release);addEventListener('blur',release);

/* ---------- Start ---------- */
mount();document.documentElement.classList.add('go');
if(document.documentElement.classList.contains('will-intro'))displayIntro();
else{if(location.hash)toHash(location.hash,'auto');else if(history.state?.y)scrollTo(0,history.state.y);playFrom(bedStart)}
})();
