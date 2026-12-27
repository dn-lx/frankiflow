import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const read=p=>readFileSync(p,'utf8').replace(/\r\n/g,'\n');
// The calculator is asserted as one source: page controller plus the shared estimate and document modules.
const calculatorJs=()=>['js/calculator','calculator-text','calculator-shared','calculator-print','calculator-pdf'].map(name=>read(`public/assets/${name}.js`)).join('\n');
const siteJs=()=>read('public/assets/js/site.js');
const siteCss=()=>read('public/assets/site.css');
const settingsJs=()=>read('public/assets/js/settings.js');
const pageFiles=()=>readdirSync('public',{recursive:true}).map(f=>'public/'+String(f).replaceAll('\\','/')).filter(f=>f.endsWith('index.html')&&!/\/(admin|preisrechner)\//.test(f));
const MAIN=['public/index.html','public/en/index.html','public/calculator/index.html','public/en/calculator/index.html'];

test('public pages match their sources in site/',()=>{
  execFileSync(process.execPath,['site/build.cjs','--check'],{stdio:'pipe'});
});

test('every local file a public page refers to exists',()=>{
  const missing=[];
  for(const page of pageFiles()){
    for(const [,url] of read(page).matchAll(/(?:src|href|poster)="(\/[^"#?]*)/g)){
      const file='public'+(url.endsWith('/')?url+'index.html':url);
      if(!existsSync(file)&&!url.startsWith('/.netlify'))missing.push(page+' -> '+url);
    }
  }
  assert.deepEqual(missing,[]);
});

test('admin page still loads every script and stylesheet it needs',()=>{
  const seen=new Set();
  const visit=file=>{
    if(seen.has(file))return;seen.add(file);
    assert.ok(existsSync(file),file);
    const src=read(file);
    for(const [,ref] of src.matchAll(/(?:from\s*|import\s*\(?\s*|@import\s+(?:url\()?)['"]([./][^'"?]*)/g)){
      visit(ref.startsWith('/')?'public'+ref:'public/assets/'+ref.replace('./',''));
    }
  };
  const refs=[...read('public/admin/index.html').matchAll(/(?:src|href)="(\/assets\/[^"?]+\.(?:js|css))/g)].map(m=>'public'+m[1]);
  assert.ok(refs.includes('public/assets/admin.js')&&refs.includes('public/assets/password-toggle.js'));
  refs.forEach(visit);
  assert.ok(seen.has('public/assets/admin-base.js'));
});

test('About Us is a homepage section only',()=>{
  assert.equal(existsSync('public/about/index.html'),false);
  assert.match(read('public/index.html'),/<section class="about" id="about">/);
});

test('public pages have no inline scripts, which the content security policy blocks',()=>{
  for(const page of pageFiles())assert.doesNotMatch(read(page),/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>|\son(?:click|load|submit)=/i,page);
});

test('public pages share one header, navigation and footer without old product links',()=>{
  for(const page of MAIN){
    const html=read(page);
    assert.equal((html.match(/<header class="mast/g)||[]).length,1,page);
    assert.equal((html.match(/<footer class="foot/g)||[]).length,1,page);
    assert.doesNotMatch(html,/calcpura|frankiholz|stay\.frankiflow/i,page);
    assert.doesNotMatch(html,/\\n/,page);
  }
});

test('calculator page has the controls its controller needs, in both languages',()=>{
  const js=calculatorJs();
  for(const page of MAIN.slice(2)){
    const html=read(page);
    for(const id of ['calculatorForm','areaSqm','windowSqm','visitPrice','monthlyPrice','promoHint','requestService','downloadQuote','printQuote','printInvoice','printSheet','mobilePriceBar','mobileVisitPrice','mobileMonthPrice']){
      assert.ok(html.includes('id="'+id+'"'),page+' #'+id);
    }
  }
  assert.match(js,/addEventListener\('click'/);
  assert.match(js,/calculator-engine\.js/);
});

test('contact with quotation sends admin and customer email events',()=>{
  const js=siteJs();
  assert.match(js,/event_type:'admin_enquiry'/);
  assert.match(js,/event_type:'enquiry_received'/);
  assert.match(js,/attach_quote:true/);
  assert.match(js,/frankiflow_quote_requests/);
});

test('contact forms do not depend on the CDN database client',()=>{
  const js=siteJs();
  assert.match(js,/import\('\/assets\/public-rest\.js'\)/);
  assert.doesNotMatch(js,/esm\.sh|backend\.js/);
  assert.doesNotMatch(read('public/assets/public-rest.js'),/esm\.sh|backend\.js/);
});

test('contact form cannot put personal data into the address when its script is missing',()=>{
  for(const page of MAIN.slice(0,2))assert.match(read(page),/<form[^>]*id="quoteForm"[^>]*method="post"|<form[^>]*method="post"[^>]*id="quoteForm"/i,page);
});

test('window cleaning is a per-visit add-on in the engine',()=>{
  assert.match(read('public/assets/calculator-engine.js'),/window/i);
  assert.match(calculatorJs(),/windowOnly/);
});

test('checklist uses database data with a built-in fallback',()=>{
  const checklists=read('public/assets/checklists.js');
  for(const key of ['buero','airbnb','treppenhaus','deep','windows'])assert.match(checklists,new RegExp('\\b'+key+':'));
  assert.match(calculatorJs(),/checklists\.js/);
});

test('calculator and generated documents explain the estimate before the final quotation',()=>{
  const html=read('public/calculator/index.html'),js=calculatorJs();
  assert.match(html,/unverbindliche Kostenschätzung/);
  assert.match(html,/Vor-Ort-Termin/);
  assert.match(js,/KOSTENSCHÄTZUNG/);
  assert.match(js,/NON-BINDING ESTIMATE/);
  assert.match(js,/prüfen und vermessen wir die tatsächlichen Flächen/);
  assert.match(js,/verify and measure the actual areas/);
  assert.match(siteJs(),/Besichtigung & genaues Angebot anfragen/);
  assert.match(siteJs(),/Request site visit & final quotation/);
});

test('German public UI uses Preisrechner while English keeps Calculator',()=>{
  assert.doesNotMatch(read('public/index.html'),/>[^<]*Calculator[^<]*</);
  assert.match(read('public/index.html'),/Preisrechner/);
  assert.match(read('public/en/index.html'),/calculator/i);
});

test('Admin settings are the public source of truth',()=>{
  const admin=read('public/assets/admin-base.js'),settings=settingsJs(),calc=calculatorJs();
  assert.match(admin,/from\('pricing_config'\)\.upsert\(payload,\{onConflict:'key'\}\)/);
  assert.match(settings+siteJs(),/promotion_settings/);
  assert.match(siteJs(),/onReturn/);
  assert.match(calc,/onReturn/);
  assert.match(calc,/pricing_config/);
  for(const page of MAIN.slice(0,2)){
    assert.match(read(page),/data-promo/,page);
    assert.doesNotMatch(read(page),/25 ?% (?:Rabatt|discount)/,page);
  }
});

test('active pricing fallbacks use the current 20 percent promotion',()=>{
  assert.match(read('public/assets/pricing.js'),/first_month_discount_pct:20/);
  assert.match(calculatorJs(),/first_month_discount_pct:20/);
});

test('current HWK Betriebsnummer is used in public legal and generated documents',()=>{
  for(const src of [calculatorJs(),read('public/impressum/index.html')]){
    assert.match(src,/4323852/);
    assert.doesNotMatch(src,/69471447/);
  }
});

test('enquiry success requires the admin notification email',()=>{
  const js=siteJs();
  assert.match(js,/return admin\.status==='rejected'\?'unmailed':'ok'/);
  assert.match(js,/info@frankiflow\.de/);
});

test('custom analytics events carry only allowlisted non-PII context',()=>{
  const analytics=read('public/assets/posthog.js');
  for(const event of ['enquiry_submitted','estimate_pdf_downloaded','estimate_print_started','estimate_request_opened']){
    assert.match(analytics,new RegExp(event));
    assert.match(calculatorJs()+siteJs(),new RegExp(event));
  }
  assert.match(siteJs(),/capture\('enquiry_submitted',\{source:mail\.source\|\|'calculator',service_key:row\.service_key,language:en\?'en':'de'\}\)/);
  assert.doesNotMatch(analytics,/customer_email|customer_phone|customer_name|message|address/i);
});

// Unchanged rules for documents, engine, admin and analytics.

test('print includes logo, organisation and founder',()=>{const js=calculatorJs();assert.match(js,/frankiflow-full-transparent-1024\.png/);assert.match(js,/FrankiFlow Gebäudereinigung &amp; Objektbetreuung/);assert.match(js,/Inura Devasurendra/);assert.doesNotMatch(js,/FrankiFlow Unternehmensdaten/);assert.match(js,/await waitForImages\(sheet\)/)});

test('admin exposes editable window contract reductions',()=>{assert.match(read('public/admin/index.html'),/id="windowContractGrid"/);const js=read('public/assets/admin-base.js');assert.match(js,/data-window-contract/);assert.match(js,/contract_reduction_pct:windowReductions/)});

test('config does not auto-start stale calculator side-effect modules',()=>{const cfg=read('public/assets/config.js');assert.doesNotMatch(cfg,/calculator-overrides|calculator-mobile-island|calculator-header-revert/)});

test('quotation includes property area and supports direct PDF download',()=>{
  const js=calculatorJs(),html=read('public/calculator/index.html');
  assert.match(html,/id="downloadQuote"/);
  assert.match(js,/downloadQuote:'Kostenschätzung direkt herunterladen'/);
  assert.match(js,/downloadQuote:'Download estimate PDF'/);
  assert.match(js,/Reinigungsfläche':'Floor area'/);
  assert.match(js,/Glasfläche':'Glass area'/);
  assert.match(js,/jspdf@4\.2\.1/);
  assert.match(js,/doc\.save\(/);
  assert.match(js,/downloadQuote'\)[\s\S]{0,200}await downloadQuotePdf\(\)/);
});

test('print CSS avoids fixed A4-height boxes that create Safari blank pages',()=>{
  const css=siteCss();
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

test('print pagination is iOS-safe and only breaks when a following print page exists',()=>{const css=siteCss(),js=calculatorJs();assert.match(css,/\.print-sheet\{[^}]*min-height:0!important[^}]*height:auto!important/s);assert.match(css,/\.print-document\{[^}]*height:auto;min-height:296mm[^}]*break-inside:avoid-page[^}]*overflow:visible[^}]*display:flex[^}]*flex-direction:column/s);assert.match(css,/\.print-checklist-document\{[^}]*height:auto;min-height:296mm[^}]*break-before:auto;page-break-before:auto[^}]*overflow:visible[^}]*display:flex[^}]*flex-direction:column/s);assert.match(css,/\.has-following-print-page\{break-after:page!important;page-break-after:always!important\}/);assert.match(js,/print-document\$\{includeChecklist\?' has-following-print-page':''\}/);assert.match(js,/print-checklist-document\$\{i<groups\.length-1\?' has-following-print-page':''\}/);});

test('every browser-print page anchors the company footer to the bottom without fixed page height',()=>{const css=siteCss(),js=calculatorJs();assert.match(css,/\.print-document\{[^}]*height:auto;min-height:296mm[^}]*display:flex[^}]*flex-direction:column/s);assert.match(css,/\.print-checklist-document\{[^}]*height:auto;min-height:296mm[^}]*display:flex[^}]*flex-direction:column/s);assert.match(css,/\.print-company-footer\{[^}]*position:static[^}]*margin-top:auto[^}]*border-top:/s);assert.doesNotMatch(css,/\.print-document\{[^}]*;height:29[67]mm(?:;|})/s);assert.doesNotMatch(css,/\.print-checklist-document\{[^}]*;height:29[67]mm(?:;|})/s);assert.match(js,/print-checklist-note[\s\S]*\$\{companyFooter\(''\)\}/);assert.match(js,/pdfFooter\(doc\);doc\.addPage/);assert.match(js,/pdfFooter\(doc\);\n\}/);});

test('V2 calculator engine matches the deployed live pricing formula',()=>{
  const engine=read('public/assets/calculator-engine.js');
  assert.match(engine,/const gradient=Number\(cfg\.service_settings\?\.gradient_per_sqm\|\|0\)/);
  assert.match(engine,/const base=Number\(service\.base_1m\|\|0\)/);
  assert.doesNotMatch(engine,/calibrated_base_1m|service\.gradient_per_sqm/);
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
  // Nothing is stored on the visitor's device; the only thing read is the admin's own "do not count me" switch.
  const measuring=analytics+read('public/assets/engagement.js');
  assert.doesNotMatch(measuring,/setItem|sessionStorage|indexedDB|document\.cookie/);
  assert.deepEqual(measuring.match(/localStorage[^)]*\)/g),["localStorage.getItem('frankiflow-no-statistics')"]);
  assert.doesNotMatch(measuring,/\.value\b|FormData/);
  for(const forbidden of ['customer_name','customer_email','customer_phone','requestMessage','customerAddress']){
    assert.doesNotMatch(analytics,new RegExp(forbidden));
  }
  assert.doesNotMatch(netlify,/us\.i\.posthog\.com/);
  assert.match(privacy,/Besucherstatistik und Heatmap/);
  assert.match(privacy,/IP-Adresse wird nicht gespeichert/);
  assert.match(privacy,/keine Analyse-Cookies/);
  assert.match(privacy,/serverseitig an den Analysedienst PostHog/);
});
