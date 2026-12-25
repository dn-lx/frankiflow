// Builds the public pages into public/ (npm run site). The admin area, functions and pricing modules are not touched.
// node site/build.cjs --check fails when public/ does not match the sources.
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const C=require('./content/live.json'),X=require('./content/text.cjs'),SEO=require('./content/seo.cjs'),BASE=require('./content/admin-baseline.json'),calculator=require('./calculator-page.cjs');
const OUT=path.join(__dirname,'../public');
const CHECK=process.argv.includes('--check'),stale=[];
const put=(p,s)=>{const f=path.join(OUT,p);if(CHECK){if(!fs.existsSync(f)||fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n')!==s)stale.push(p);return}fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s)};
const src=f=>fs.readFileSync(path.join(__dirname,'src',f),'utf8').replace(/\r\n/g,'\n');
const fingerprint=v=>{let h=5381;for(const c of JSON.stringify(v))h=(h*33^c.codePointAt(0))>>>0;return h.toString(36)};
const scripts=Object.fromEntries(['pre.js','site.js','calculator.js','settings.js'].map(f=>[f,src(f)]));
scripts['settings.js']=scripts['settings.js'].replace('__BASELINE__',JSON.stringify(Object.fromEntries(Object.entries(BASE).map(([k,v])=>[k,fingerprint(v)]))));
const css=['final.css','site.css','calculator.css','print.css'].map(src).join('\n');
const V=crypto.createHash('sha256').update(css+Object.values(scripts).join('')).digest('hex').slice(0,10);
const home=l=>l?'/en/':'/';
const esc=s=>String(s).replace(/&(?!\w+;)/g,'&amp;').replace(/"/g,'&quot;');
const plain=s=>s.replace(/&shy;/g,'').replace(/&amp;/g,'&');
const pic=(k,{alt='',cls='',sizes='100vw',eager}={})=>{const one=/^w-/.test(k);return `<img${cls?` class="${cls}"`:''} src="/assets/img/${one?k:k+'-1600'}.webp"${one?'':` srcset="/assets/img/${k}-800.webp 800w,/assets/img/${k}-1600.webp 1600w" sizes="${sizes}"`} alt="${esc(alt)}"${eager?' fetchpriority="high"':' loading="lazy" decoding="async"'}>`};
const arrow='<span aria-hidden="true">↗</span>';
const services=X.services.map((s,i)=>({...s,url:l=>'/'+C.pages[i][l].slug+'/'}));
const calcUrl=l=>l?'/en/calculator/':'/calculator/';
const svcLink=(s,l)=>s.calc?`${calcUrl(l)}?service=${s.calc}`:`${home(l)}?service=${s.key}#kontakt`;

function nav(l,page){const T=X.nav,h=page==='home'?'':home(l);
 return T.map(([de,en,p])=>{const href=p==='calculator'?calcUrl(l):p===''?(h||'#start'):h+p;const cur=(p===''&&page==='home')||(p==='calculator'&&page==='calculator');return `<a href="${href}"${cur?' aria-current="page"':''}>${l?en:de}</a>`}).join('')}
const wa=()=>`<a class="cta wa" href="${X.contact.wa}" target="_blank" rel="noopener" aria-label="WhatsApp" title="WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></a>`;
function header(l,page){const t=(d,e)=>l?e:d;return `<header class="mast"><a class="brand" href="${page==='home'?'#start':home(l)}" aria-label="FrankiFlow"><img class="ffmark" src="/assets/img/gmark.webp" alt=""><img class="ffword" src="/assets/img/word.webp" alt=""></a>
<nav aria-label="${t('Hauptnavigation','Main navigation')}">${nav(l,page)}</nav><div class="right">
<div class="langs" role="group" aria-label="${t('Sprache','Language')}">${['DE','EN'].map((n,i)=>`<button type="button" aria-pressed="${l===i}"${l===i?'':' data-action="language"'}>${n}</button>`).join('')}</div>
${wa()}<button type="button" class="menu" data-action="menu" aria-label="${t('Menü öffnen','Open menu')}" aria-haspopup="dialog"><i></i><i></i></button></div></header>`}

function footer(l){const t=(d,e)=>l?e:d,c=X.contact;return `<footer class="foot">
<div class="footgrid">
<div class="fbrand"><a class="brand" href="${home(l)}" aria-label="FrankiFlow"><img class="ffmark" src="/assets/img/gmark.webp" alt=""><img class="ffword" src="/assets/img/word.webp" alt=""></a><p>${t('Gebäudereinigung & Objektbetreuung','Building cleaning & property care')}<br>${X.area[l]}</p><p><a href="${calcUrl(l)}">${t('Preis direkt einschätzen? Preisrechner öffnen','Want a quick estimate? Open the calculator')} ↗</a></p></div>
<div><h3>${t('Leistungen','Services')}</h3>${services.map((s,i)=>`<a href="${s.url(l)}">${s.name[l]}</a>`).join('')}</div>
<div><h3>FrankiFlow</h3><a href="${home(l)}#about">${t('Über uns','About us')}</a><a href="${home(l)}#faq">FAQ</a><a href="${calcUrl(l)}">${t('Preisrechner','Calculator')}</a><a href="${home(l)}#kontakt">${t('Angebot anfragen','Request a quote')}</a></div>
<div><h3>${t('Kontakt','Contact')}</h3><a href="tel:${c.tel}">${c.phone}</a><a href="mailto:${c.mail}">${c.mail}</a><a href="${c.wa}" target="_blank" rel="noopener">WhatsApp</a><span>${SEO.hours.text[l]}</span><a href="${SEO.google.profile}" target="_blank" rel="noopener">${t('Google-Profil','Google profile')} ↗</a><a href="${SEO.google.review}" target="_blank" rel="noopener">${t('Bei Google bewerten','Review us on Google')} ↗</a></div>
</div>
<p class="giant" aria-hidden="true">${(l?'More than cleaning.':'Mehr als Reinigung.').split(' ').map(w=>`<span><b>${w}</b></span>`).join(' ')}</p>
<div class="legalrow"><span>© 2026 FrankiFlow. ${t('Mehr als Reinigung.','More than cleaning.')}</span><span>${t('Betriebsnummer','Company no.')} 4323852</span><a href="${l?'/en':''}/impressum/">${t('Impressum','Legal notice')}</a><a href="${l?'/en':''}/datenschutz/">${t('Datenschutz','Privacy policy')}</a><a href="${l?'/en':''}/company-policy/">Company Policy</a><button type="button" data-action="credit">${t('Bildnachweise','Photo credits')}</button><a class="madeby" href="https://dnlx.net/" target="_blank" rel="noopener">${t('Webentwicklung: DNLX','Website by DNLX')}</a></div>
</footer>`}

// Structured data: one business entry that every page points to.
const biz={'@id':X.site+'/#business'};
const business={...JSON.parse(X.ld),...biz,'@context':undefined,image:X.site+'/assets/img/og.jpg',logo:X.site+'/assets/img/gmark.png',address:{'@type':'PostalAddress',streetAddress:SEO.address.street,postalCode:SEO.address.postcode,addressLocality:SEO.address.city,addressRegion:'Hessen',addressCountry:'DE'},openingHoursSpecification:{'@type':'OpeningHoursSpecification',dayOfWeek:['Monday','Tuesday','Wednesday','Thursday','Friday'],opens:SEO.hours.opens,closes:SEO.hours.closes},hasMap:SEO.google.profile,sameAs:[SEO.google.profile]};
const faqLd=(list,l)=>({'@type':'FAQPage',mainEntity:list.map(f=>({'@type':'Question',name:f.q[l],acceptedAnswer:{'@type':'Answer',text:f.a[l]}}))});
const crumbs=(l,name,p)=>({'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:l?'Home':'Startseite',item:X.site+home(l)},{'@type':'ListItem',position:2,name,item:X.site+p}]});
const graph=(...items)=>({'@context':'https://schema.org','@graph':[business,...items]});

function doc({l,page,path:p,alt,title,desc,main,ld,noindex}){const t=(d,e)=>l?e:d,U=X.site;const de=l?alt:p,en=l?p:alt;
 return `<!DOCTYPE html>
<html lang="${t('de','en')}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#06233b">
${noindex?'<meta name="robots" content="noindex">':`<link rel="canonical" href="${U+p}"><link rel="alternate" hreflang="de-DE" href="${U+de}"><link rel="alternate" hreflang="en" href="${U+en}"><link rel="alternate" hreflang="x-default" href="${U+de}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website"><meta property="og:site_name" content="FrankiFlow"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${U+p}"><meta property="og:image" content="${U}/assets/img/og.jpg"><meta property="og:image:alt" content="FrankiFlow – ${t('Gebäudereinigung & Objektbetreuung','Building cleaning & property care').replace('&','&amp;')}"><meta property="og:locale" content="${t('de_DE','en_GB')}"><meta name="twitter:card" content="summary_large_image">`}
<link rel="icon" href="/assets/img/favicon.ico">
<link rel="preload" href="/assets/fonts/manrope.woff2" as="font" type="font/woff2" crossorigin>
${page==='home'?'<link rel="preload" href="/assets/score.mp3" as="fetch" crossorigin>':''}
<link rel="stylesheet" href="/assets/site.css?v=${V}">
<script src="/assets/js/pre.js?v=${V}"></script>
<script defer src="/assets/js/gsap.min.js"></script>
<script defer src="/assets/js/site.js?v=${V}"></script>
<script type="module" src="/assets/posthog.js"></script>
${ld?`<script type="application/ld+json">${JSON.stringify(ld)}</script>`:''}
</head>
<body data-page="${page}" data-alt="${alt}">
<a class="skip" href="#main">${t('Zum Inhalt','Skip to content')}</a>
<div id="site" class="d0">${main}${footer(l)}</div>
<div id="arrival" hidden></div>
<dialog id="panel" aria-labelledby="modalHeading"></dialog>
</body>
</html>`}

function hero(l){const t=(d,e)=>l?e:d;return `<section class="opening" id="start">${header(l,'home')}
<div class="hero"><div class="cine"><img alt="" src="/assets/img/hero-1600.webp" srcset="/assets/img/hero-900.webp 900w,/assets/img/hero-1600.webp 1600w,/assets/img/hero-2560.webp 2560w" sizes="(max-width:680px) 190vw,100vw" fetchpriority="high"></div>
<div class="copy"><h1>${X.h1[l].split('|').map(v=>`<span><b>${v}</b></span>`).join('')}</h1><p class="intro">${X.intro[l]}</p><div class="actions">
<a class="cta" href="#kontakt">${t('Anfrage planen','Plan enquiry')} ${arrow}</a><a class="more" href="#leistungen">${t('Leistungen','Services')} ↗</a></div></div>
<div class="rail"><div class="cities">Frankfurt am Main <i></i> ${t('Nürnberg','Nuremberg')}</div>
<div class="skyTools"><button type="button" class="credit" data-action="credit" aria-label="${t('Bildnachweis','Photo credit')}" title="${t('Bildnachweis','Photo credit')}"><svg aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v2"/></svg></button></div></div></div></section>`}

const mapSvg=(()=>{const el={a:{},setAttribute(k,v){this.a[k]=v},innerHTML:''};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'content/map.cjs'),'utf8'),{document:{currentScript:{previousElementSibling:el}}});return l=>{let h=el.innerHTML;if(l)h=h.replace('>Nürnberg<','>Nuremberg<');return `<svg class="map" viewBox="0 0 860 480" role="img" aria-label="${l?'Map: Frankfurt am Main and Nuremberg with the river Main':'Karte: Frankfurt am Main und Nürnberg mit dem Main'}">${h}</svg>`}})();
const about=['DE_about','EN_about'].map(k=>[...C.live[k].matchAll(/<summary><span>([\s\S]*?)<\/span><\/summary><div class="about-accordion-copy">([\s\S]*?)<\/div><\/details>/g)].map(m=>({h:m[1],b:m[2].trim()})));
const opt=(l,sel='')=>services.map(s=>`<option value="${s.key}"${s.key===sel?' selected':''}>${s.name[l]}</option>`).join('');

function form(l,sel=''){const t=(d,e)=>l?e:d;return `<form id="quoteForm" method="post" novalidate>
<label>${t('Name','Name')} *<input name="customer_name" autocomplete="name" required></label>
<label>${t('E-Mail','Email')} *<input name="customer_email" type="email" autocomplete="email" required></label>
<label>${t('Telefon','Phone')}<input name="customer_phone" type="tel" autocomplete="tel"></label>
<label>${t('Postleitzahl','Postcode')}<input name="postcode" inputmode="numeric" autocomplete="postal-code" maxlength="10"></label>
<label>${t('Firma / Objekt','Company / property')}<input name="company_name" autocomplete="organization"></label>
<label>${t('Leistung','Service')}<select name="service_key"><option value="">${t('Bitte wählen','Please choose')}</option>${opt(l,sel)}</select></label>
<label class="wide">${t('Ihre Nachricht','Your message')}<textarea name="message" rows="4" placeholder="${t('Objektart, Fläche, gewünschte Häufigkeit, Besonderheiten','Property type, area, preferred frequency, special requirements')}"></textarea></label>
<div class="wide check"><input type="checkbox" id="privacy" name="privacy_accepted" required><label for="privacy">${t('Ich stimme der Verarbeitung meiner Angaben zu. Es gelten die','I agree to my details being processed. The')} <a href="${l?'/en':''}/datenschutz/">${t('Datenschutzerklärung','privacy policy')}</a> ${t('und die','and')} <a href="${l?'/en':''}/company-policy/">Company Policy</a>${t('.',' apply.')} *</label></div>
<div class="wide notice" id="quoteNotice" role="status" aria-live="polite" hidden></div>
<button class="cta wide" type="submit">${t('Anfrage senden','Send enquiry')} ${arrow}</button></form>`}
function enquiry(l,sel=''){const t=(d,e)=>l?e:d,c=X.contact;return `<section class="ask" id="kontakt"><div class="askcopy">${pic('chairs',{sizes:'(max-width:980px) 100vw,45vw'})}<div>
<h2 data-rise>${X.titles.ask[l]}</h2><p>${t('Beschreiben Sie kurz Ihr Objekt und Ihren Bedarf. Wir melden uns persönlich bei Ihnen.','Briefly describe your property and what you need. We will get back to you personally.')}</p>
<dl><div><dt>${t('Telefon','Phone')}</dt><dd><a href="tel:${c.tel}">${c.phone}</a></dd></div><div><dt>${t('E-Mail','Email')}</dt><dd><a href="mailto:${c.mail}">${c.mail}</a></dd></div><div><dt>${t('Öffnungszeiten','Opening hours')}</dt><dd>${SEO.hours.text[l]}</dd></div><div><dt>${t('Einsatzgebiet','Service area')}</dt><dd>${X.area[l]}</dd></div></dl>
<a class="cta wa" href="${c.wa}" target="_blank" rel="noopener">${t('Direkt per WhatsApp schreiben','Message us on WhatsApp')} ${arrow}</a></div></div>
<div class="askform"><p class="lead">${t('Kostenlos und unverbindlich anfragen','Free, non-binding enquiry')}</p>${form(l,sel)}</div></section>`}

function homePage(l){const t=(d,e)=>l?e:d;
const seq=`<section class="seq" aria-label="${t('Einblick','A closer look')}"><div class="stage">${X.seq.map((s,i)=>`<figure class="shot s${i}">${pic(s.img,{alt:s.alt[l]})}</figure>`).join('')}<div class="lines">${X.seq.map((s,i)=>`<p class="line l${i}">${s.t[l]}</p>`).join('')}</div><div class="ticks" aria-hidden="true"><i></i><i></i><i></i></div></div></section>`;
const serv=`<section class="serv" id="leistungen"><div class="head"><h2 data-rise>${t('Sauber. Zuverlässig. Passend zu Ihrem Objekt.','Clean. Reliable. Right for your property.')}</h2><p>${t('Von regelmäßiger Büroreinigung bis zum flexiblen Airbnb-Turnover – mit klar definierten Leistungen und direkter Kommunikation.','From regular office cleaning to flexible Airbnb turnovers, with clearly defined services and direct communication.')}</p></div>
<div class="pans">${services.map((s,i)=>`<article class="pan${i?'':' on'}">${pic(s.img,{sizes:'(max-width:980px) 100vw,50vw'})}<h3><button type="button" aria-expanded="${!i}" aria-controls="pan${i}">${s.name[l]}</button></h3><div class="pbody" id="pan${i}"><p>${s.text[l]}</p><div><a class="cta" href="${s.url(l)}">${t('Leistung ansehen','View service')} ${arrow}</a><a class="more" href="${svcLink(s,l)}">${s.calc?t('Preis berechnen','Estimate price'):t('Angebot anfragen','Request a quote')} ↗</a></div></div></article>`).join('')}</div></section>`;
const wipe=`<section class="wipe"><div class="stage"><div class="clean">${pic('atrium',{alt:t('Helles Atrium nach der Reinigung','Bright atrium after cleaning')})}</div><div class="dirty"><img src="/assets/img/atrium-dirty.webp" alt="" loading="lazy"></div><div class="blade" aria-hidden="true"><i></i></div>
<div class="wcopy"><h2>${t('Ein Zug.<br>Volle Klarheit.','One stroke.<br>Total clarity.')}</h2></div>
<label class="wrange"><span>${t('Scheibe abziehen','Wipe the glass')}</span><input type="range" min="0" max="100" value="0" aria-label="${t('Scheibe abziehen','Wipe the glass')}"></label></div></section>`;
const nums=`<section class="nums"><h2 class="vh">${t('FrankiFlow in Zahlen','FrankiFlow in figures')}</h2><dl>${X.numbers.map((n,i)=>`<div${i?'':' data-promo'}><dd data-num="${n.n}"><span class="vh">${n.n}${n.u}</span><span class="roll" aria-hidden="true">${String(n.n).split('').map(d=>`<span class="dig" data-d="${d}"><b>${[0,1,2,3,4,5,6,7,8,9].join('<br>')}</b></span>`).join('')}<em>${n.u}</em></span></dd><dt>${n.t[l]}</dt></div>`).join('')}</dl></section>`;
const calc=`<section class="teas" id="preis"><div><h2 data-rise>${t('In wenigen Klicks zum transparenten Richtpreis.','A transparent estimate in just a few clicks.')}</h2><p>${t('Leistung, Fläche und Häufigkeit wählen. Der Richtpreis ist kostenlos, unverbindlich und ohne Registrierung.','Choose service, area and frequency. The estimate is free, non-binding and needs no registration.')}</p></div>
<div class="tcalc" id="teaser"><fieldset><legend>${t('Leistung','Service')}</legend><div class="chips">${services.filter(s=>s.calc).map((s,i)=>`<label><input type="radio" name="tservice" value="${s.calc}"${i?'':' checked'}><span>${s.name[l]}</span></label>`).join('')}</div></fieldset>
<label class="rng"><span>${t('Fläche','Area')} <output id="tareaOut">100 m²</output></span><input type="range" id="tarea" name="tarea" min="20" max="600" step="10" value="100"></label>
<label class="sel">${t('Häufigkeit','Frequency')}<select id="tfreq" name="tfreq">${X.freq.map(f=>`<option value="${f.key}"${f.key==='weekly1'?' selected':''}>${f.l[l]}</option>`).join('')}</select></label>
<div class="tres" aria-live="polite"><div><span>${t('Pro Termin','Per visit')}</span><strong id="tvisit">–</strong></div><div><span>${t('Pro Monat','Per month')}</span><strong id="tmonth">–</strong></div><div><span>${t('1. Monat als Neukunde','1st month as a new customer')}</span><strong id="tfirst">–</strong></div></div>
<a class="cta" id="tgo" href="${calcUrl(l)}">${t('Preis genau berechnen','Calculate in detail')} ${arrow}</a><small>${t('Unverbindlicher Richtpreis ohne MwSt.','Non-binding estimate, VAT not included.')}</small></div></section>`;
const proc=`<section class="proc" id="ablauf"><div class="procpic">${X.steps.map((s,i)=>pic(s.img,{cls:i?'':'on',sizes:'(max-width:980px) 100vw,50vw'})).join('')}</div><div class="proctxt"><h2 data-rise>${X.titles.proc[l]}</h2><ol>${X.steps.map((s,i)=>`<li class="${i?'':'on'}"><span class="n" aria-hidden="true">${i+1}</span><div><h3>${s.name[l]}</h3><p>${s.text[l]}</p>${i==1?`<a class="more" href="${calcUrl(l)}">${t('Preisrechner öffnen','Open the calculator')} ↗</a>`:i==2?`<a class="more" href="#kontakt">${t('Angebot anfragen','Request a quote')} ↗</a>`:''}</div></li>`).join('')}</ol></div></section>`;
const ab=`<section class="about" id="about"><h2 data-rise>${t('Die Geschichte hinter FrankiFlow.','The story behind FrankiFlow.')}</h2><div class="rows">${about[l].map((a,i)=>`<div class="row"><h3><button type="button" aria-expanded="false" aria-controls="ab${i}"><span>${a.h}</span><i aria-hidden="true"></i></button></h3><div class="rbody" id="ab${i}" inert><div><div class="rin"><div class="rtext">${a.b}</div>${pic(['sky','desk','nue'][i],{sizes:'(max-width:980px) 100vw,35vw'})}</div></div></div></div>`).join('')}</div></section>`;
const map=`<section class="area" id="einsatzgebiet"><div class="areatxt"><h2 data-rise>${t('FrankiFlow für Frankfurt am Main, Nürnberg & Umgebung.','FrankiFlow for Frankfurt am Main, Nuremberg & surroundings.')}</h2><p>${X.areaText[l]}</p>
<form class="plz" id="plz" method="post" novalidate><label for="plzIn">${t('Liegt Ihr Objekt in unserem Gebiet?','Is your property in our area?')}</label><div><input id="plzIn" name="plz" inputmode="numeric" maxlength="5" placeholder="${t('Postleitzahl','Postcode')}" autocomplete="postal-code"><button class="cta" type="submit">${t('Prüfen','Check')}</button></div><p id="plzOut" role="status" aria-live="polite"></p></form></div><div class="mapbox">${mapSvg(l)}</div></section>`;
const faq=`<section class="faq" id="faq"><div><h2 data-rise>${t('Gebäudereinigung in Frankfurt & Nürnberg: kurz beantwortet.','Cleaning in Frankfurt & Nuremberg: quick answers.')}</h2><p>${t('Die wichtigsten Punkte vor Ihrer ersten Anfrage.','The key points before your first enquiry.')}</p></div><div class="qs">${X.faq.map(f=>`<details><summary>${f.q[l]}</summary><p>${f.a[l]}</p></details>`).join('')}</div></section>`;
const ld=graph({'@type':'WebSite','@id':X.site+'/#website',url:X.site+'/',name:'FrankiFlow',inLanguage:['de','en'],publisher:biz},faqLd(X.faq,l));
return doc({l,page:'home',path:home(l),alt:home(1-l),title:t('Gebäudereinigung Frankfurt &amp; Nürnberg | FrankiFlow','Cleaning Company Frankfurt &amp; Nuremberg | FrankiFlow'),desc:SEO.home.desc[l],ld,main:`<main id="main">${hero(l)}${seq}${serv}${wipe}${nums}${calc}${proc}${ab}${map}${faq}${enquiry(l)}</main>`})}

const subhero=(l,page,{h1,lead='',img,alt='',actions=''})=>`<section class="opening sub" id="start">${header(l,page)}<div class="subhero">${img?`<div class="subpic">${pic(img,{alt,eager:true})}</div>`:''}<div class="subcopy"><h1>${h1}</h1>${lead?`<p class="intro">${lead}</p>`:''}${actions?`<div class="actions">${actions}</div>`:''}</div></div></section>`;
function servicePage(i,l){const t=(d,e)=>l?e:d,s=services[i],p=C.pages[i][l],seo=SEO.services[s.key],url='/'+p.slug+'/';
 const next=[1,2,3].map(k=>services[(i+k)%services.length]);
 return doc({l,page:'service',path:'/'+p.slug+'/',alt:'/'+C.pages[i][1-l].slug+'/',title:esc(seo.title[l]),desc:seo.desc[l],ld:graph({'@type':'Service',name:plain(p.h1),serviceType:s.name[l],description:seo.desc[l],url:X.site+url,image:`${X.site}/assets/img/${s.img}-1600.webp`,provider:biz,areaServed:business.areaServed},crumbs(l,s.name[l],url),faqLd(seo.faq,l)),main:`<main id="main" data-service="${s.key}">${subhero(l,'service',{h1:p.h1,lead:p.lead,img:s.img,alt:seo.alt[l],actions:`<a class="cta" href="${svcLink(s,l).replace(/^.*#kontakt$/,'#kontakt')}">${s.calc?t('Preis berechnen','Estimate price'):t('Angebot anfragen','Request a quote')} ${arrow}</a>${s.calc?`<a class="more" href="#kontakt">${t('Angebot anfragen','Request a quote')} ↗</a>`:''}`})}
<section class="prose"><article>${p.body.replace(/<h2>/g,'<h2 data-rise>')}</article><aside>${pic(s.img2,{alt:seo.alt2[l],sizes:'(max-width:980px) 100vw,40vw'})}<dl>${X.numbers.slice(0,3).map((n,i)=>`<div${i?'':' data-promo'}><dd>${n.n}${n.u}</dd><dt>${n.t[l]}</dt></div>`).join('')}</dl></aside></section>
${X.check[s.list]?`<section class="tasks" data-list="${s.list}"><h2 data-rise>${t('Was dazugehört','What is included')}</h2><p>${X.checkNote[l]}</p><div class="tgrid">${(X.check[s.list]||[]).map(g=>`<div${g.optional?' class="optn"':''}><h3>${g.title[l]}</h3><ul>${g.items.map(x=>`<li>${x[l]}</li>`).join('')}</ul></div>`).join('')}</div></section>`:""}
<section class="faq"><div><h2 data-rise>${t('Häufige Fragen','Frequently asked questions')}</h2><p>${plain(p.h1)}</p></div><div class="qs">${seo.faq.map(f=>`<details><summary>${f.q[l]}</summary><p>${f.a[l]}</p></details>`).join('')}</div></section>
<section class="others"><h2 data-rise>${t('Weitere Leistungen','More services')}</h2><div>${next.map(n=>`<a href="${n.url(l)}">${pic(n.img,{sizes:'(max-width:680px) 100vw,33vw'})}<span>${n.name[l]} <b aria-hidden="true">↗</b></span></a>`).join('')}</div></section>${enquiry(l,s.key)}</main>`})}

function calcPage(l){const t=(d,e)=>l?e:d,T=X.calc[l?'en':'de'],c=X.contact;
 return doc({l,page:'calculator',path:calcUrl(l),alt:calcUrl(1-l),title:SEO.calculator.title[l],ld:graph(crumbs(l,t('Preisrechner','Calculator'),calcUrl(l))),desc:SEO.calculator.desc[l],main:`<main id="main">${subhero(l,'calculator',{h1:T.title.replace(' <em>','<br>').replace('</em>',''),lead:T.intro,img:'glass'})}
${calculator({l,T,phone:c.phone,tel:c.tel,mail:c.mail})}</main>`})}

const inner=h=>h.replace(/^[\s\S]*?<h1>[\s\S]*?<\/h1>/,'').replace(/(<\/div>\s*(<\/section>)?\s*)$/,'').replace(/<div class="legal-warning"[^>]*>[\s\S]*?<\/div>/g,'').replace(/<p class="muted">Hinweis: Prüfen Sie dieses Impressum[\s\S]*?<\/p>/,'').replace('Geschäftsanschrift bitte ergänzen','<mark class="gap" data-legal="street">Geschäftsanschrift bitte ergänzen</mark>').replace(/<span id="(owner|street|city)">/g,(m,k)=>k==='street'?'<span>':`<span data-legal="${k}">`).replace(/ id="(phone|mail)"/g,'').replace(/<p id="responsible">([^,<]+), ([^,<]+), /,'<p><span data-legal="owner">$1</span>, <span data-legal="city">$2</span>, ');
const legal={impressum:['Impressum','Legal notice'],datenschutz:['Datenschutzerklärung','Privacy policy'],'company-policy':['Company Policy','Company Policy']};
function legalPage(k,l){const t=(d,e)=>l?e:d;let body;
 if(k==='impressum')body=l?X.imprintEN:inner(C.live.DE_impressum);
 else if(k==='datenschutz')body=inner(l?C.live.EN_datenschutz:C.live.DE_datenschutz);
 else body=(l?'<div class="gap" lang="en">This policy is currently available in German only.</div>':'')+`<div lang="de">${inner(C.live['EN_company-policy'])}</div>`;
 // The address here is the fallback; the admin area can still change it.
 if(k==='impressum')body=body.replace(/<mark class="gap" data-legal="street">[^<]*<\/mark>/,`<span data-legal="street">${SEO.address.street}</span>`).replace(/(data-legal="city">)[^<]*/g,`$1${SEO.address.postcode} ${SEO.address.city}`);
 if(l)body=body.replace(/href="\/datenschutz\/"/g,'href="/en/datenschutz/"');
 return doc({l,page:'legal',path:`${l?'/en':''}/${k}/`,alt:`${l?'':'/en'}/${k}/`,title:`${legal[k][l]}${l&&k==='company-policy'?' (in German)':''} | FrankiFlow`,desc:`${legal[k][l]} – FrankiFlow ${t('Gebäudereinigung & Objektbetreuung, Frankfurt am Main','Cleaning & Property Care, Frankfurt am Main')}`,main:`<main id="main">${subhero(l,'legal',{h1:legal[k][l].replace('Datenschutzerklärung','Datenschutz&shy;erklärung')})}<section class="legal"><article>${body}</article></section></main>`})}

const urls=[];const page=(p,h)=>{put(p+'index.html',h);urls.push('/'+p)};
for(const l of [0,1]){const e=l?'en/':'';page(e,homePage(l));for(let i=0;i<services.length;i++)page(C.pages[i][l].slug+'/',servicePage(i,l));page(e+'calculator/',calcPage(l));for(const k in legal)page(e+k+'/',legalPage(k,l))}
put('404.html',doc({l:0,page:'legal',path:'/404.html',alt:'/en/',title:'Seite nicht gefunden | FrankiFlow',desc:'Seite nicht gefunden',noindex:true,main:`<main id="main">${subhero(0,'legal',{h1:'Diese Seite gibt es nicht.',lead:'Vielleicht wurde sie verschoben. Zurück zur Startseite oder direkt zum Preisrechner. · This page does not exist.',img:'stairwell',actions:`<a class="cta" href="/">Zur Startseite ${arrow}</a><a class="more" href="/calculator/">Preisrechner ↗</a>`})}</main>`}));
put('robots.txt',`User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${X.site}/sitemap.xml\n`);
put('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.map((u,i)=>{const n=urls.length/2,de=X.site+urls[i%n],en=X.site+urls[i%n+n],a=(h,x)=>`<xhtml:link rel="alternate" hreflang="${h}" href="${x}"/>`;return `<url><loc>${X.site+u}</loc>${a('de-DE',de)}${a('en',en)}${a('x-default',de)}</url>`}).join('\n')}\n</urlset>\n`);
// Public ownership proofs, not secrets: Google Search Console and IndexNow (Bing).
put('google8c271aedd694e512.html','google-site-verification: google8c271aedd694e512.html');
put('425cd8336f3e2dc6810b103052d1db67.txt','425cd8336f3e2dc6810b103052d1db67');
put('assets/site.css',css);
for(const f in scripts)put('assets/js/'+f,scripts[f]);
if(stale.length){console.error('Run "npm run site": out of date in public/: '+stale.join(', '));process.exit(1)}
console.log(urls.length+(CHECK?' pages are up to date':' pages built'));
