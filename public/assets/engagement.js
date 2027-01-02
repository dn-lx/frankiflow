// Measures how a page is used, for the statistics and the heat map in the admin: seconds per page area,
// scroll depth and where people click. It never reads what visitors type and stores nothing on the device.
const IDLE=30000,MAX_CLICKS=40,COLUMNS=20,ROWS=40;
let seconds=0,areas={},clicks=[],lastAction=Date.now(),deepest=0,reported=0;

export const device=()=>innerWidth<768?'phone':innerWidth<1100?'tablet':'desktop';
const nameOf=el=>el.id||el.classList[0]||'';
const pageAreas=()=>document.querySelectorAll('#main > section, footer.foot');

function measureDepth(){
  const page=document.documentElement;
  deepest=Math.max(deepest,(scrollY+innerHeight)/page.scrollHeight*100);
}
setInterval(()=>{
  if(document.visibilityState!=='visible'||Date.now()-lastAction>IDLE)return;
  seconds++;measureDepth();
  const middle=innerHeight/2;
  for(const area of pageAreas()){
    const box=area.getBoundingClientRect();
    if(box.top<=middle&&box.bottom>middle){const name=nameOf(area);areas[name]=(areas[name]||0)+1;break}
  }
},1000);

for(const type of ['scroll','pointermove','pointerdown','keydown'])addEventListener(type,()=>{lastAction=Date.now()},{passive:true,capture:true});

addEventListener('click',event=>{
  if(clicks.length>=MAX_CLICKS||!event.isTrusted||!(event.target instanceof Element)||!event.detail)return;
  const area=event.target.closest('.mast, dialog, #main > section, footer.foot');
  if(!area)return;
  const box=area.getBoundingClientRect(),cell=(position,size,parts)=>Math.min(parts-1,Math.max(0,Math.floor(position/size*parts)));
  const button=event.target.closest('a, button, summary');
  const label=button?(button.getAttribute('aria-label')||button.textContent).replace(/\s+/g,' ').trim().slice(0,40):'';
  clicks.push([area.matches('.mast')?'mast':nameOf(area),cell(event.clientX-box.left,box.width,COLUMNS),cell(event.clientY-box.top,box.height,ROWS),label]);
},{capture:true});

/** Returns what was measured since the last call and starts again; null if there is nothing new. */
export function takeEngagement(){
  const depth=[25,50,75,100].filter(step=>step>reported&&deepest>=step-1);
  const result=seconds||clicks.length?{seconds,depth,areas,clicks}:null;
  if(result){reported=depth.at(-1)??reported;seconds=0;areas={};clicks=[]}
  return result;
}
/** A new page starts at the top again. */
export function resetDepth(){deepest=0;reported=0}
