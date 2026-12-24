// Sliders for the title, logo and header size. The values are saved with the website texts (admin-base.js).
import { effectiveHeaderHeight, normalizeHeaderHeight, normalizeHeaderLogoWidth } from './header-logo-settings.js';

const $=s=>document.querySelector(s);
const heroSize=v=>Math.min(88,Math.max(34,Number(v)||64));
const SLIDERS=[['heroTitleSize',heroSize],['headerLogoSize',normalizeHeaderLogoWidth],['headerHeightSize',normalizeHeaderHeight]];

function show(id,value){
  $('#'+id).value=value;$('#'+id+'Value').textContent=value;
  if(document.activeElement!==$('#'+id+'Number'))$('#'+id+'Number').value=value;
  const width=normalizeHeaderLogoWidth($('#headerLogoSize').value),applied=effectiveHeaderHeight(width,$('#headerHeightSize').value);
  $('#headerHeightAppliedValue').textContent=applied;
  $('#headerLogoPreviewBrand').style.setProperty('--logo-k',Math.min(1.8,width/90));
  $('#headerLogoPreviewStage').style.minHeight=applied+'px';
}
const sync=()=>SLIDERS.forEach(([id,clean])=>show(id,clean($('#'+id).value)));

for(const [id,clean] of SLIDERS){
  $('#'+id).addEventListener('input',event=>show(id,clean(event.target.value)));
  const number=$('#'+id+'Number');
  number.addEventListener('input',()=>show(id,clean(number.value)));
  number.addEventListener('change',()=>{number.value=$('#'+id).value});
}
$('#siteForm').addEventListener('frankiflow:loaded',sync);
sync();
