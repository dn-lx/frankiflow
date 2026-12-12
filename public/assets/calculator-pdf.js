// Direct PDF download of the estimate, drawn with jsPDF. Used by calculator-app-v3.js.
import { $, lang, calc, t, money, checklistText, checklistGroups, summaryRows } from './calculator-shared.js';

let jsPdfModulePromise=null;
async function loadJsPdf(){
  if(!jsPdfModulePromise)jsPdfModulePromise=import('https://esm.sh/jspdf@4.2.1?bundle');
  return jsPdfModulePromise;
}
async function imageDataUrl(url){
  const response=await fetch(url,{cache:'force-cache'});if(!response.ok)throw new Error('Logo load failed');
  const blob=await response.blob();
  return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});
}
function safePdfName(value){
  return String(value||'quotation').normalize('NFKD').replace(/[^a-z0-9_-]+/gi,'-').replace(/^-+|-+$/g,'').slice(0,50)||'quotation';
}
function pdfFooter(doc){
  const pageHeight=doc.internal.pageSize.getHeight();
  doc.setDrawColor(214,224,228);doc.setLineWidth(.25);doc.line(16,pageHeight-29,194,pageHeight-29);
  doc.setTextColor(11,45,75);doc.setFont('helvetica','bold');doc.setFontSize(8);doc.text('FrankiFlow Gebäudereinigung & Objektbetreuung',16,pageHeight-24);
  doc.setFont('helvetica','normal');doc.setTextColor(83,105,117);doc.setFontSize(6.8);
  doc.text('Inura Devasurendra · Founder',16,pageHeight-20);
  doc.text('+49 176 62493041 · info@frankiflow.de · www.frankiflow.de',16,pageHeight-16);
  doc.text('Tax no. 014/811/68462 · Employer no. 4323852 · W-IdNr. DE464605581',16,pageHeight-12);
}
function pdfBrandBar(doc){
  const pageWidth=doc.internal.pageSize.getWidth();
  doc.setFillColor(11,45,75);doc.rect(0,0,pageWidth*.58,3,'F');
  doc.setFillColor(27,153,152);doc.rect(pageWidth*.58,0,pageWidth*.24,3,'F');
  doc.setFillColor(111,207,131);doc.rect(pageWidth*.82,0,pageWidth*.18,3,'F');
}
function pdfAddLogo(doc,logo,x=16,y=8,maxW=45,maxH=22){
  if(!logo)return;
  try{
    const props=doc.getImageProperties(logo);
    const ratio=props?.width&&props?.height?props.width/props.height:2;
    let w=maxW,h=w/ratio;
    if(h>maxH){h=maxH;w=h*ratio;}
    doc.addImage(logo,'PNG',x,y,w,h,undefined,'FAST');
  }catch(error){console.warn('PDF logo unavailable',error);}
}
function pdfChecklistCardHeight(doc,section,width){
  doc.setFont('helvetica','bold');doc.setFontSize(8.6);
  const titleLines=doc.splitTextToSize(section.title,width-11);
  let height=8+titleLines.length*4;
  if(section.optional)height+=4;
  doc.setFont('helvetica','normal');doc.setFontSize(7.2);
  for(const item of section.items){
    const lines=doc.splitTextToSize(String(item),width-16);
    height+=Math.max(1,lines.length)*3.45+1.5;
  }
  return Math.max(20,height+4);
}
function pdfDrawChecklistCard(doc,section,x,y,width,height){
  const optional=Boolean(section.optional);
  doc.setDrawColor(optional?226:218,optional?211:228,optional?172:232);
  doc.setFillColor(optional?255:248,optional?251:251,optional?241:252);
  doc.setLineWidth(.28);doc.roundedRect(x,y,width,height,2.2,2.2,'FD');
  doc.setFillColor(optional?174:27,optional?139:153,optional?69:152);doc.roundedRect(x,y,3.2,height,2.2,2.2,'F');

  doc.setFont('helvetica','bold');doc.setFontSize(8.6);doc.setTextColor(optional?126:11,optional?100:45,optional?42:75);
  const titleLines=doc.splitTextToSize(section.title,width-11);
  doc.text(titleLines,x+7,y+6.5);
  let cy=y+6.5+titleLines.length*4;
  if(optional){
    doc.setFontSize(5.8);doc.setTextColor(154,120,49);
    doc.text(lang==='de'?'OPTIONAL / NACH VEREINBARUNG':'OPTIONAL / BY AGREEMENT',x+7,cy+1.5);
    cy+=5;
  }
  doc.setFont('helvetica','normal');doc.setFontSize(7.2);doc.setTextColor(74,94,107);
  for(const item of section.items){
    const lines=doc.splitTextToSize(String(item),width-16);
    doc.setDrawColor(optional?168:27,optional?136:153,optional?67:152);
    doc.setLineWidth(.25);doc.roundedRect(x+7,cy-2.3,3,3,.55,.55,'S');
    if(!optional){
      doc.setDrawColor(27,153,152);doc.setLineWidth(.38);
      doc.line(x+7.65,cy-.9,x+8.3,cy-.15);doc.line(x+8.3,cy-.15,x+9.45,cy-1.75);
    }
    doc.setTextColor(74,94,107);doc.text(lines,x+12,cy);
    cy+=Math.max(1,lines.length)*3.45+1.5;
  }
}
function pdfChecklistHeader(doc,group,index,total,primary,secondary,logo,continued=false){
  pdfBrandBar(doc);pdfAddLogo(doc,logo,16,8,40,19);
  doc.setFont('helvetica','bold');doc.setTextColor(11,45,75);doc.setFontSize(7);
  doc.text(lang==='de'?'LEISTUNGSCHECKLISTE':'SERVICE CHECKLIST',194,10,{align:'right'});
  doc.setFontSize(16);doc.text(group.label,194,18,{align:'right'});
  doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(122,135,144);
  doc.text(continued?(lang==='de'?'Fortsetzung':'Continued'):`${index+1} / ${total}`,194,23.5,{align:'right'});

  doc.setFillColor(246,250,250);doc.setDrawColor(226,234,236);doc.setLineWidth(.25);doc.roundedRect(16,31,178,16,2.2,2.2,'FD');
  doc.setFont('helvetica','normal');doc.setTextColor(126,140,149);doc.setFontSize(6.2);
  doc.text(lang==='de'?'KUNDE / OBJEKT':'CLIENT / PROPERTY',21,36);
  doc.text(lang==='de'?'LEISTUNGSBEREICH':'SERVICE SCOPE',116,36);
  doc.setFont('helvetica','bold');doc.setTextColor(35,55,68);doc.setFontSize(8.5);
  doc.text(primary||'—',21,41);
  doc.text(group.label,116,41);
  if(secondary){
    doc.setFont('helvetica','normal');doc.setTextColor(111,128,138);doc.setFontSize(6.2);
    const detail=doc.splitTextToSize(secondary.replace(/<br>/g,' · '),82);doc.text(detail.slice(0,1),21,45);
  }
  return 53;
}
function pdfChecklistPage(doc,group,index,total,primary,secondary,logo){
  doc.addPage('a4','portrait');
  let startY=pdfChecklistHeader(doc,group,index,total,primary,secondary,logo,false);
  const cardW=86,gap=6,leftX=16,rightX=16+cardW+gap,maxY=251;
  let cols=[startY,startY];

  for(const section of group.sections){
    let height=pdfChecklistCardHeight(doc,section,cardW);
    let col=cols[0]<=cols[1]?0:1;
    if(cols[col]+height>maxY){
      const other=col===0?1:0;
      if(cols[other]+height<=maxY)col=other;
      else{
        pdfFooter(doc);doc.addPage('a4','portrait');
        startY=pdfChecklistHeader(doc,group,index,total,primary,secondary,logo,true);
        cols=[startY,startY];col=0;
      }
    }
    const x=col===0?leftX:rightX;
    pdfDrawChecklistCard(doc,section,x,cols[col],cardW,height);
    cols[col]+=height+4;
  }

  const note=checklistText().note;
  let noteY=Math.max(cols[0],cols[1])+2;
  if(noteY<253){
    const noteLines=doc.splitTextToSize(note,166);
    const noteH=7+noteLines.length*3.2;
    if(noteY+noteH<267){
      doc.setFillColor(239,248,247);doc.setDrawColor(211,235,232);doc.roundedRect(16,noteY,178,noteH,2,2,'FD');
      doc.setFont('helvetica','normal');doc.setTextColor(90,116,122);doc.setFontSize(6.7);
      doc.text(noteLines,21,noteY+5);
    }
  }
  pdfFooter(doc);
}
export async function downloadQuotePdf(){
  if(!calc)return;
  const button=$('#downloadQuote'),old=button?.textContent||'';
  if(button){button.disabled=true;button.textContent=lang==='de'?'PDF wird erstellt …':'Creating PDF …';}
  try{
    const {jsPDF}=await loadJsPdf();
    const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true});
    const pageWidth=doc.internal.pageSize.getWidth(),locale=lang==='de'?'de-DE':'en-GB';
    const today=new Date().toLocaleDateString(locale);
    const name=$('#customerName')?.value.trim()||'—',company=$('#customerCompany')?.value.trim()||'',email=$('#customerEmail')?.value.trim()||'',phone=$('#customerPhone')?.value.trim()||'',address=$('#customerAddress')?.value.trim()||'';
    const primary=company||name;
    const secondary=[company?name:'',address,email,phone].filter(Boolean).join(' · ');
    const featured=calc.promoPct?calc.firstMonth:calc.monthly;
    const rows=summaryRows(calc);
    const vatNote=calc.vatRate?(lang==='de'?'MwSt. enthalten.':'VAT included.'):(lang==='de'?'MwSt. nicht enthalten.':'VAT not included.');
    let pdfLogo='';try{pdfLogo=await imageDataUrl('/assets/brand/frankiflow-full-transparent-1024.png');}catch(error){console.warn('PDF logo unavailable',error);}

    pdfBrandBar(doc);pdfAddLogo(doc,pdfLogo,16,8,45,22);
    doc.setFillColor(242,249,248);doc.setDrawColor(220,238,236);doc.setLineWidth(.25);doc.roundedRect(143,8,51,22,2.2,2.2,'FD');
    doc.setFont('helvetica','bold');doc.setTextColor(72,101,109);doc.setFontSize(6.4);doc.text(lang==='de'?'KOSTENSCHÄTZUNG':'ESTIMATE',190,13,{align:'right'});
    doc.setTextColor(11,45,75);doc.setFontSize(21);doc.text(money(featured),190,21,{align:'right'});
    doc.setFont('helvetica','normal');doc.setTextColor(111,137,142);doc.setFontSize(6.6);doc.text(calc.promoPct?(lang==='de'?'1. Vertragsmonat':'1st contract month'):(lang==='de'?'Monatlicher Betrag':'Monthly amount'),190,26,{align:'right'});

    doc.setFillColor(249,251,252);doc.setDrawColor(226,233,237);doc.roundedRect(16,37,178,20,2.2,2.2,'FD');
    doc.setFont('helvetica','normal');doc.setTextColor(132,145,153);doc.setFontSize(6.3);doc.text(lang==='de'?'KUNDE / OBJEKT':'CLIENT / PROPERTY',21,42);
    doc.setFont('helvetica','bold');doc.setTextColor(23,37,53);doc.setFontSize(10.5);doc.text(primary,21,48);
    if(secondary){doc.setFont('helvetica','normal');doc.setTextColor(111,125,135);doc.setFontSize(6.8);doc.text(doc.splitTextToSize(secondary,102).slice(0,1),21,53);}
    doc.setFont('helvetica','normal');doc.setTextColor(137,148,155);doc.setFontSize(6.3);doc.text(lang==='de'?'DATUM':'DATE',145,42);doc.text(lang==='de'?'VERTRAGSLAUFZEIT':'CONTRACT DURATION',145,49);
    doc.setFont('helvetica','bold');doc.setTextColor(54,71,84);doc.setFontSize(7.4);doc.text(today,190,42,{align:'right'});doc.text(`${calc.months} ${calc.months===1?t('month'):t('months')}`,190,49,{align:'right'});

    doc.setFillColor(27,153,152);doc.roundedRect(16,64,2.4,13,1,1,'F');
    doc.setFont('helvetica','bold');doc.setTextColor(11,45,75);doc.setFontSize(12.4);doc.text(calc.serviceLabel,22,69);
    doc.setFont('helvetica','normal');doc.setTextColor(116,134,144);doc.setFontSize(7.4);const areaLabel=calc.windowOnly?(lang==='de'?'Glasfläche':'Glass area'):(lang==='de'?'Reinigungsfläche':'Floor area');const areaValue=Number(calc.windowOnly?calc.windowArea:calc.area)||0;doc.text(`${money(calc.monthly)} / ${lang==='de'?'Monat':'month'} · ${areaLabel}: ${areaValue} m² · ${vatNote}`,22,74);

    let y=83;
    doc.setDrawColor(220,228,232);doc.line(16,y-3,194,y-3);
    for(const [label,value] of rows){
      doc.setFont('helvetica','normal');doc.setTextColor(111,125,135);doc.setFontSize(8);doc.text(String(label),16,y);
      doc.setFont('helvetica','bold');doc.setTextColor(23,37,53);doc.text(String(value),194,y,{align:'right'});
      doc.setDrawColor(237,241,243);doc.line(16,y+3,194,y+3);y+=8;
    }

    y+=2;doc.setFont('helvetica','normal');doc.setTextColor(97,113,125);doc.setFontSize(9);doc.text(lang==='de'?'Regulärer Monat':'Regular month',16,y);
    doc.setFont('helvetica','bold');doc.setTextColor(23,37,53);doc.setFontSize(10);doc.text(money(calc.monthly),194,y,{align:'right'});y+=8;
    if(calc.promoPct){
      doc.setFillColor(237,249,247);doc.roundedRect(16,y-5,178,10,2,2,'F');
      doc.setTextColor(11,112,110);doc.setFontSize(8);doc.text(lang==='de'?'1. Monat mit Neukundenrabatt':'1st month with new-customer discount',20,y+1);
      doc.setFontSize(10);doc.text(money(calc.firstMonth),190,y+1,{align:'right'});y+=13;
    }
    const note=lang==='de'?'Diese Kostenschätzung ist unverbindlich und basiert auf Ihren Angaben. Nach dem ersten Vor-Ort-Termin prüfen und vermessen wir die tatsächlichen Flächen und berücksichtigen Zustand, Zugänglichkeit sowie weitere objektspezifische Faktoren. Anschließend erstellen wir Ihnen ein genaues Angebot.':'This cost estimate is non-binding and based on the information provided. At the first on-site visit, we verify and measure the actual areas and assess the condition, accessibility and other property-specific factors. We can then prepare an accurate quotation based on the verified scope.';
    const noteLines=doc.splitTextToSize(note,164);
    const noteH=9+noteLines.length*3.2;
    doc.setFillColor(245,250,249);doc.setDrawColor(210,232,229);doc.roundedRect(16,y,178,noteH,2.2,2.2,'FD');
    doc.setFont('helvetica','bold');doc.setTextColor(11,112,110);doc.setFontSize(6.8);doc.text(lang==='de'?'WICHTIG · UNVERBINDLICHE KOSTENSCHÄTZUNG':'IMPORTANT · NON-BINDING ESTIMATE',21,y+5);
    doc.setFont('helvetica','normal');doc.setTextColor(90,112,121);doc.setFontSize(6.6);doc.text(noteLines,21,y+9.5);
    pdfFooter(doc);

    if($('#includeChecklist')?.checked){
      const groups=checklistGroups();
      groups.forEach((group,index)=>pdfChecklistPage(doc,group,index,groups.length,primary,secondary,pdfLogo));
    }

    const subject=safePdfName(company||name||calc.serviceLabel);
    const date=new Date().toISOString().slice(0,10);
    doc.save(`${lang==='de'?'FrankiFlow-Kostenschaetzung':'FrankiFlow-Estimate'}-${subject}-${date}.pdf`);window.frankiflowAnalytics?.capture('estimate_pdf_downloaded',{service_key:calc.serviceKey,language:lang});
  }catch(error){
    console.error('Direct quotation PDF failed',error);
    alert(lang==='de'?'Der direkte PDF-Download konnte nicht erstellt werden. Bitte nutzen Sie alternativ „Drucken / als PDF sichern“.':'The direct PDF download could not be created. Please use “Print / Save as PDF” instead.');
  }finally{
    if(button){button.disabled=false;button.textContent=old||t('downloadQuote');}
  }
}
