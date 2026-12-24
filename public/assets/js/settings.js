// Applies what the admin area stores (texts, contact data, visibility, photos, promotion) to the generated pages.
import { publicSelect } from '/assets/public-rest.js';
import { withoutRetiredText } from '/assets/retired-services.js';

// Fingerprints of the admin texts this design was written from. A text replaces the design's own
// wording only once somebody changes it in the admin area.
const BASELINE={"hero_eyebrow":"73s7c5","hero_eyebrow_en":"1ta7xqg","hero_title":"u0wf51","hero_title_en":"1m9cyi","hero_subtitle":"1b2uii1","hero_subtitle_en":"1s00exa","offer_text":"19xm2xw","offer_text_en":"vcyqqz","primary_cta_label":"sdk8vp","primary_cta_label_en":"ifwpy2","secondary_cta_label":"w2jm87","secondary_cta_label_en":"148x627","faq_title":"1orq16s","faq_title_en":"fm4avw","faq_intro":"166i88t","faq_intro_en":"ifjfc5","faq_items":"1tlf8v7","about_sections":"tk04wr"};
const fingerprint=v=>{let h=5381;for(const c of JSON.stringify(v))h=(h*33^c.codePointAt(0))>>>0;return h.toString(36)};
const filled=v=>Array.isArray(v)?v.length>0:typeof v==='string'?v.trim()!=='':v!=null;
const $=(s,p=document)=>p.querySelector(s),$$=(s,p=document)=>[...p.querySelectorAll(s)];
const media=path=>'/media/'+String(path).split('/').map(encodeURIComponent).join('/');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const make=(tag,props={},...kids)=>{const el=Object.assign(document.createElement(tag),props);el.append(...kids);return el};
const PHOTO={buero:'office',airbnb:'airbnb',treppenhaus:'staircase',grundreinigung:'deep',objektbetreuung:'property'};
const SECTIONS={hero:'.hero',advantages:'.nums',services:'#leistungen',about:'#about',process:'#ablauf',gallery:'#galerie',faq:'#faq',contact:'#kontakt'};

const rows=(table,query)=>publicSelect(table,query).then(r=>{if(!r.ok)throw new Error(table+' '+r.status);return r.json()});
let loads={};
const once=(key,load)=>loads[key]??=load().catch(e=>{loads[key]=undefined;throw e});
export function refresh(){loads={}}

function text(el,value){if(el&&el.textContent!==value)el.textContent=value}
const paragraphs=value=>String(value).split(/\n\s*\n/).filter(p=>p.trim()).map(p=>make('p',{textContent:p.trim()}));

function applyTexts(s,en){
 const changed=k=>filled(s[k])&&fingerprint(s[k])!==BASELINE[k]?s[k]:null;
 const get=key=>changed(en?key+'_en':key);
 const pick=(item,key)=>(en?item[key+'_en']||item[key+'_de']:item[key+'_de']||item[key+'_en'])||'';
 const title=get('hero_title'),h1=$('.hero h1');
 if(title&&h1){h1.replaceChildren(make('span',{},make('b',{textContent:title})));h1.classList.add('long')}
 const size=Number(s.hero_title_size_px);if(h1&&size)h1.style.setProperty('--hero-k',clamp(size,34,88)/50);
 const simple={hero_subtitle:'.hero .intro',secondary_cta_label:'.hero .actions .cta',primary_cta_label:'#tgo',faq_title:'#faq h2',faq_intro:'#faq h2+p',offer_text:'.nums dl>div:nth-child(2) dt'};
 for(const key in simple){const v=get(key);if(v)text($(simple[key]),v)}
 const eyebrow=get('hero_eyebrow'),giant=$('.giant');
 if(eyebrow&&giant)giant.replaceChildren(...eyebrow.split(' ').flatMap(w=>[make('span',{},make('b',{textContent:w})),' ']));
 const faq=changed('faq_items'),qs=$('#faq .qs');
 if(faq&&qs)qs.replaceChildren(...faq.map(f=>make('details',{},make('summary',{textContent:pick(f,'question')}),make('p',{textContent:withoutRetiredText(pick(f,'answer'))}))));
 const about=changed('about_sections');
 if(about)$$('#about .row').forEach((row,i)=>{const a=about[i];row.hidden=!a;if(a){text($('button span',row),pick(a,'heading'));$('.rtext',row).replaceChildren(...paragraphs(pick(a,'body')))}});
}

function applyContact(s){
 const mail=s.email||'info@frankiflow.de',phone=s.phone||'+49 176 62493041',wa=/^https:\/\//.test(s.whatsapp_url||'')?s.whatsapp_url:'https://wa.link/9knp7y';
 for(const a of $$('a[href^="mailto:"]')){a.href='mailto:'+mail;if(a.textContent.includes('@'))text(a,mail)}
 for(const a of $$('a[href^="tel:"]')){a.href='tel:'+phone.replace(/\s/g,'');if(/^[+\d\s]+$/.test(a.textContent))text(a,phone)}
 for(const a of $$('a.wa,a[href^="https://wa."]'))a.href=wa;
 for(const [key,field] of [['owner','legal_owner'],['city','legal_postcode_city'],['street','legal_street']])
  for(const el of $$(`[data-legal=${key}]`))if(filled(s[field])){text(el,s[field]);el.classList.remove('gap')}
 return {mail,wa};
}

function applyVisibility(s){
 const v=s.section_visibility||{};
 for(const key in SECTIONS){
  const off=v[key]===false,where=SECTIONS[key];for(const el of $$(where))el.hidden=off;
  if(where[0]==='#')for(const a of $$(`a[href$="${where}"]`))a.classList.toggle('off',off);
 }
}

function applyHeader(s){
 const root=document.documentElement.style;
 root.setProperty('--logo-k',clamp((Number(s.header_logo_width_px)||90)/90,1,1.8));
 root.setProperty('--head-extra',clamp((Number(s.header_height_px)||100)-100,0,90)+'px');
}

function applyPromotion(p){
 const pct=clamp(Number(p?.first_month_discount_pct??20)||0,0,100),on=p?.enabled!==false&&pct>0;
 for(const box of $$('[data-promo]')){
  box.hidden=!on;const value=$('dd',box);if(!value||!on)continue;
  if(value.dataset.num===undefined){text(value,pct+' %');continue}
  if(value.dataset.num===String(pct))continue;
  value.dataset.num=pct;text($('.vh',value),pct+' %');
  const roll=$('.roll',value),unit=$('em',roll);
  roll.replaceChildren(...String(pct).split('').map(d=>{const b=make('b');b.innerHTML=[...'0123456789'].join('<br>');const digit=make('span',{className:'dig'},b);digit.dataset.d=d;return digit}),unit);
 }
}

function galleryPhotos(category,limit){
 return rows('frankiflow_gallery',new URLSearchParams({select:'*',active:'eq.true',category:'eq.'+category,order:'sort_order.asc,created_at.desc',limit}));
}
function applyGallery(photos,en){
 $('#galerie')?.remove();const before=$('#faq');if(!before||!photos.length)return;
 const grid=make('div',{className:'galgrid'},...photos.map(p=>{
  const title=(en&&p.title_en)||p.title||'',img=make('img',{loading:'lazy',decoding:'async',src:media(p.storage_path),alt:(en&&p.alt_text_en)||p.alt_text||title});
  return make('figure',{},img,...(title?[make('figcaption',{textContent:title})]:[]));
 }));
 before.before(make('section',{id:'galerie',className:'gal'},make('h2',{textContent:en?'A look at our work.':'Einblicke in unsere Arbeit.'}),grid));
}
// Service pages show the checklist stored in the admin area; the built one stays when none is stored.
function applyChecklist(box,sections,en){
 const say=(de,english)=>(en&&english)||de||'';
 if(!box||!Array.isArray(sections)||!sections.length)return;
 $('.tgrid',box).replaceChildren(...sections.map(s=>make('div',{className:s.optional?'optn':''},make('h3',{textContent:say(s.title_de,s.title_en)}),make('ul',{},...(s.items||[]).map(i=>make('li',{textContent:say(i.de,i.en)}))))));
}
function swapPhoto(img,path){if(!img||!path)return;const src=media(path);if(img.getAttribute('src')===src)return;img.removeAttribute('srcset');img.src=src}

// Resolves to the contact data in use, or null while the backend cannot be reached (the page then keeps its own texts).
export async function applySettings(en){
 const main=$('main'),category=PHOTO[main?.dataset.service],home=!!$('.hero'),tasks=$('.tasks[data-list]'),list=tasks?.dataset.list;
 const [settings,promo,photos,lists]=await Promise.allSettled([
  once('settings',()=>rows('frankiflow_site_settings','select=*&id=eq.1')),
  once('promotion',()=>rows('pricing_config','select=value&key=eq.promotion_settings&is_public=eq.true')),
  home?once('gallery',()=>galleryPhotos('general',8)):category?once(category,()=>galleryPhotos(category,1)):[],
  list?once('list-'+list,()=>rows('frankiflow_checklists','select=sections&service_key=eq.'+list)):[]
 ]);
 if(!main?.isConnected)return null;
 if(photos.status==='fulfilled'){if(home)applyGallery(photos.value,en);else swapPhoto($('.subpic img'),photos.value[0]?.storage_path)}
 if(lists.status==='fulfilled')applyChecklist(tasks,lists.value[0]?.sections,en);
 if(promo.status==='fulfilled'&&promo.value[0])applyPromotion(promo.value[0].value);
 const s=settings.status==='fulfilled'?settings.value[0]:null;if(!s)return null;
 applyTexts(s,en);applyVisibility(s);applyHeader(s);swapPhoto($('.cine img'),s.hero_image_path);
 return applyContact(s);
}
