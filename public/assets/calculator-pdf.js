// Direct PDF download of the estimate, drawn with jsPDF. Used by js/calculator.js.
import { $, lang, calc, t, money, checklistText, checklistGroups, summaryRows, priceTexts } from './calculator-shared.js';

// jspdf@4.2.1 is served by this site, so the download does not depend on another server.
let jsPdfModulePromise=null;
async function loadJsPdf(){
  jsPdfModulePromise??=import('/assets/vendor/jspdf-4.2.1.min.js').then(()=>globalThis.jspdf).catch(error=>{jsPdfModulePromise=null;throw error});
  return jsPdfModulePromise;
}
// The built-in PDF fonts only know Western European characters. Everything else (ş, ł, Cyrillic …) is drawn as a sharp picture of the text.
const readable=value=>String(value??'').replace(/\u2212/g,'-').replace(/[\u2009\u202f]/g,' ');
const western=/^[\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]*$/;
function allowEveryName(doc){
  const plainText=doc.text.bind(doc),ruler=document.createElement('canvas').getContext('2d');
  // jsPDF does not know the width of €, ² and no-break spaces, so right-aligned text is measured here.
  const write=(value,x,y,options={})=>{
    if(options.align!=='right')return plainText(value,x,y,options);
    ruler.font=`${doc.getFont().fontStyle==='bold'?'700 ':''}100px Arial,Helvetica,sans-serif`;
    return plainText(value,x-ruler.measureText(value).width*doc.getFontSize()*.352778/100,y);
  };
  const picture=(value,x,y,options={})=>{
    const size=doc.getFontSize(),scale=5,mm=.352778/scale,canvas=document.createElement('canvas'),pen=canvas.getContext('2d');
    const font=`${doc.getFont().fontStyle==='bold'?'700 ':''}${size*scale}px Arial,Helvetica,sans-serif`;
    pen.font=font;canvas.width=Math.max(1,Math.ceil(pen.measureText(value).width));canvas.height=Math.ceil(size*scale*1.5);
    pen.font=font;pen.fillStyle=doc.getTextColor();pen.fillText(value,0,size*scale*1.1);
    doc.addImage(canvas.toDataURL('image/png'),'PNG',options.align==='right'?x-canvas.width*mm:x,y-size*scale*1.1*mm,canvas.width*mm,canvas.height*mm,undefined,'FAST');
  };
  doc.text=(value,x,y,options)=>{
    const lines=(Array.isArray(value)?value:[value]).map(readable);
    lines.forEach((line,i)=>(western.test(line)?write:picture)(line,x,y+i*doc.getFontSize()*.352778*1.15,options));
    return doc;
  };
}
function fit(doc,value,width){
  let line=readable(value);if(doc.getTextWidth(line)<=width)return line;
  while(line&&doc.getTextWidth(line+'…')>width)line=line.slice(0,-1);
  return line.trimEnd()+'…';
}
async function imageDataUrl(url){
  const response=await fetch(url,{cache:'force-cache'});if(!response.ok)throw new Error('Logo load failed');
  const blob=await response.blob();
  return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});
}
function safePdfName(value){
  const plain={ä:'ae',ö:'oe',ü:'ue',Ä:'Ae',Ö:'Oe',Ü:'Ue',ß:'ss',ł:'l',Ł:'L',ø:'o',Ø:'O',ı:'i'};
  return String(value||'').replace(/[äöüÄÖÜßłŁøØı]/g,c=>plain[c]).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9_-]+/gi,'-').replace(/-{2,}/g,'-').replace(/^-+|-+$/g,'').slice(0,50).replace(/-+$/,'')||'FrankiFlow';
}
function pdfFooter(doc){
  const pageHeight=doc.internal.pageSize.getHeight();
  doc.setDrawColor(214,224,228);doc.setLineWidth(.25);doc.line(16,pageHeight-29,194,pageHeight-29);
  doc.setTextColor(11,45,75);doc.setFont('helvetica','bold');doc.setFontSize(8);doc.text(lang==='de'?'FrankiFlow Gebäudereinigung & Objektbetreuung':'FrankiFlow Building Cleaning & Property Services',16,pageHeight-24);
  doc.setFont('helvetica','normal');doc.setTextColor(83,105,117);doc.setFontSize(6.8);
  doc.text(`Inura Devasurendra · ${lang==='de'?'Gründer':'Founder'}`,16,pageHeight-20);
  doc.text('+49 176 62493041 · info@frankiflow.de · www.frankiflow.de',16,pageHeight-16);
  doc.text(`${lang==='de'?'Steuernummer':'Tax no.'} 014/811/68462 · ${lang==='de'?'Betriebsnummer':'Employer no.'} 4323852 · W-IdNr. DE464605581`,16,pageHeight-12);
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
  if(section.optional)height+=5;
  doc.setFont('helvetica','normal');doc.setFontSize(7.2);
  for(const item of section.items){
    const lines=doc.splitTextToSize(String(item),width-16);
    height+=Math.max(1,lines.length)*3.45+1.5;
  }
  return Math.max(16,height+.5);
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
  let cy=y+8+titleLines.length*4;
  if(optional){
    doc.setFontSize(5.8);doc.setTextColor(154,120,49);
    doc.text(lang==='de'?'OPTIONAL / NACH VEREINBARUNG':'OPTIONAL / BY AGREEMENT',x+7,cy);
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
  doc.text(fit(doc,primary||'—',90),21,41);
  doc.text(fit(doc,group.label,74),116,41);
  if(secondary){
    doc.setFont('helvetica','normal');doc.setTextColor(111,128,138);doc.setFontSize(6.2);
    doc.text(fit(doc,secondary.replace(/\n/g,' · '),168),21,45);
  }
  return 53;
}
function pdfChecklistPage(doc,group,index,total,primary,secondary,logo){
  doc.addPage('a4','portrait');
  let startY=pdfChecklistHeader(doc,group,index,total,primary,secondary,logo,false);
  const cardW=86,gap=6,leftX=16,rightX=16+cardW+gap,pageBottom=265,maxY=pageBottom;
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
  doc.setFont('helvetica','normal');doc.setFontSize(6.7);
  const noteLines=doc.splitTextToSize(note,166),noteH=7+noteLines.length*3.2;
  if(noteY+noteH>pageBottom){
    pdfFooter(doc);doc.addPage('a4','portrait');
    noteY=pdfChecklistHeader(doc,group,index,total,primary,secondary,logo,true);
  }
  doc.setFillColor(239,248,247);doc.setDrawColor(211,235,232);doc.roundedRect(16,noteY,178,noteH,2,2,'FD');
  doc.setFont('helvetica','normal');doc.setTextColor(90,116,122);doc.setFontSize(6.7);
  doc.text(noteLines,21,noteY+5);
  pdfFooter(doc);
}
export async function downloadQuotePdf(){
  if(!calc)return;
  const button=$('#downloadQuote'),old=button?.textContent||'';
  if(button){button.disabled=true;button.textContent=lang==='de'?'PDF wird erstellt …':'Creating PDF …';}
  try{
    const {jsPDF}=await loadJsPdf();
    const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true});allowEveryName(doc);
    const pageWidth=doc.internal.pageSize.getWidth(),locale=lang==='de'?'de-DE':'en-GB';
    const today=new Date().toLocaleDateString(locale);
    const name=$('#customerName')?.value.trim()||'—',company=$('#customerCompany')?.value.trim()||'',email=$('#customerEmail')?.value.trim()||'',phone=$('#customerPhone')?.value.trim()||'',address=$('#customerAddress')?.value.trim()||'';
    const primary=company||name;
    const secondary=[company&&name!=='—'?name:'',address,email,phone].filter(Boolean).join('\n');
    const featured=calc.promoPct?calc.firstMonth:calc.monthly;
    const rows=summaryRows(calc),words=priceTexts(calc);
    const vatNote=calc.vatRate?(lang==='de'?'MwSt. enthalten.':'VAT included.'):(lang==='de'?'MwSt. nicht enthalten.':'VAT not included.');
    let pdfLogo='';try{pdfLogo=await imageDataUrl('/assets/brand/frankiflow-full-transparent-1024.png');}catch(error){console.warn('PDF logo unavailable',error);}

    pdfBrandBar(doc);pdfAddLogo(doc,pdfLogo,16,8,45,22);
    doc.setFillColor(242,249,248);doc.setDrawColor(220,238,236);doc.setLineWidth(.25);doc.roundedRect(143,8,51,22,2.2,2.2,'FD');
    doc.setFont('helvetica','bold');doc.setTextColor(72,101,109);doc.setFontSize(6.4);doc.text(lang==='de'?'KOSTENSCHÄTZUNG':'ESTIMATE',190,13,{align:'right'});
    doc.setTextColor(11,45,75);doc.setFontSize(21);doc.text(money(featured),190,21,{align:'right'});
    doc.setFont('helvetica','normal');doc.setTextColor(111,137,142);doc.setFontSize(6.6);doc.text(words.caption,190,26,{align:'right'});

    doc.setFillColor(249,251,252);doc.setDrawColor(226,233,237);
    doc.setFont('helvetica','bold');doc.setFontSize(10.5);const nameLines=doc.splitTextToSize(readable(primary),115);
    doc.setFont('helvetica','normal');doc.setFontSize(6.8);const detailLines=secondary?doc.splitTextToSize(readable(secondary),115):[];
    const extra=(nameLines.length-1)*4.4+Math.max(0,detailLines.length-1)*3;
    doc.roundedRect(16,37,178,20+extra,2.2,2.2,'FD');
    doc.setFont('helvetica','normal');doc.setTextColor(132,145,153);doc.setFontSize(6.3);doc.text(lang==='de'?'KUNDE / OBJEKT':'CLIENT / PROPERTY',21,42);
    doc.setFont('helvetica','bold');doc.setTextColor(23,37,53);doc.setFontSize(10.5);doc.text(nameLines,21,48);
    if(secondary){doc.setFont('helvetica','normal');doc.setTextColor(111,125,135);doc.setFontSize(6.8);doc.text(detailLines,21,53+(nameLines.length-1)*4.4);}
    doc.setFont('helvetica','normal');doc.setTextColor(137,148,155);doc.setFontSize(6.3);doc.text(lang==='de'?'DATUM':'DATE',145,42);doc.text(words.term[0].toUpperCase(),145,49);
    doc.setFont('helvetica','bold');doc.setTextColor(54,71,84);doc.setFontSize(7.4);doc.text(today,190,42,{align:'right'});doc.text(words.term[1],190,49,{align:'right'});

    doc.setFillColor(27,153,152);doc.roundedRect(16,64+extra,2.4,13,1,1,'F');
    doc.setFont('helvetica','bold');doc.setTextColor(11,45,75);doc.setFontSize(12.4);doc.text(calc.serviceLabel,22,69+extra);
    doc.setFont('helvetica','normal');doc.setTextColor(116,134,144);doc.setFontSize(7.4);const areaLabel=calc.windowOnly?(lang==='de'?'Glasfläche':'Glass area'):(lang==='de'?'Reinigungsfläche':'Floor area');const areaValue=Number(calc.windowOnly?calc.windowArea:calc.area)||0;doc.text(`${words.line} · ${areaLabel}: ${areaValue} m² · ${vatNote}`,22,74+extra);

    let y=85.2+extra;
    doc.setDrawColor(220,228,232);doc.line(16,y-5,194,y-5);
    for(const [label,value] of rows){
      doc.setFont('helvetica','normal');doc.setTextColor(111,125,135);doc.setFontSize(8);doc.text(String(label),16,y);
      doc.setFont('helvetica','bold');doc.setTextColor(23,37,53);doc.text(String(value),194,y,{align:'right'});
      doc.setDrawColor(237,241,243);doc.line(16,y+3,194,y+3);y+=8;
    }

    y+=2;doc.setFont('helvetica','normal');doc.setTextColor(97,113,125);doc.setFontSize(9);doc.text(words.regular,16,y);
    doc.setFont('helvetica','bold');doc.setTextColor(23,37,53);doc.setFontSize(10);doc.text(money(calc.monthly),194,y,{align:'right'});y+=8;
    if(calc.promoPct){
      doc.setFillColor(237,249,247);doc.roundedRect(16,y-5,178,10,2,2,'F');
      doc.setTextColor(11,112,110);doc.setFontSize(8);doc.text(words.promo,20,y+1);
      doc.setFontSize(10);doc.text(money(calc.firstMonth),190,y+1,{align:'right'});y+=13;
    }
    const note=lang==='de'?'Diese Kostenschätzung ist unverbindlich und basiert auf Ihren Angaben. Nach dem ersten Vor-Ort-Termin prüfen und vermessen wir die tatsächlichen Flächen und berücksichtigen Zustand, Zugänglichkeit sowie weitere objektspezifische Faktoren. Anschließend erstellen wir Ihnen ein genaues Angebot.':'This cost estimate is non-binding and based on the information provided. At the first on-site visit, we verify and measure the actual areas and assess the condition, accessibility and other property-specific factors. We can then prepare an accurate quotation based on the verified scope.';
    doc.setFont('helvetica','normal');doc.setFontSize(6.6);const noteLines=doc.splitTextToSize(note,166);
    const noteH=9+noteLines.length*3.2;
    doc.setFillColor(245,250,249);doc.setDrawColor(210,232,229);doc.roundedRect(16,y,178,noteH,2.2,2.2,'FD');
    doc.setFont('helvetica','bold');doc.setTextColor(11,112,110);doc.setFontSize(6.8);doc.text(lang==='de'?'WICHTIG · UNVERBINDLICHE KOSTENSCHÄTZUNG':'IMPORTANT · NON-BINDING ESTIMATE',21,y+5);
    doc.setFont('helvetica','normal');doc.setTextColor(90,112,121);doc.setFontSize(6.6);doc.text(noteLines,21,y+9.5);
    pdfFooter(doc);

    if($('#includeChecklist')?.checked){
      const groups=checklistGroups();
      groups.forEach((group,index)=>pdfChecklistPage(doc,group,index,groups.length,primary,secondary,pdfLogo));
    }

    const subject=safePdfName(company||$('#customerName')?.value.trim()||calc.serviceLabel);
    const date=new Date().toISOString().slice(0,10);
    doc.save(`${lang==='de'?'FrankiFlow-Kostenschaetzung':'FrankiFlow-Estimate'}-${subject}-${date}.pdf`);
  }finally{
    if(button){button.disabled=false;button.textContent=old||t('downloadQuote');}
  }
}
