// Page statistics go to our own Netlify function. It counts them for the admin and forwards events to PostHog.
import { device, resetDepth, takeEngagement } from './engagement.js';

// Nothing is sent for the business's own visits (switched off in the admin) or if the browser asks not to be tracked.
let silent=navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||new URLSearchParams(location.search).get('admin')==='1';
try{silent||=localStorage.getItem('frankiflow-no-statistics')==='1'}catch{/* storage is blocked: count as usual */}
const endpoint='/api/analytics';
const distinctId=crypto.randomUUID();
const customEvents=new Map([
  ['enquiry_submitted',new Set(['source','service_key','language'])],
  ['estimate_pdf_downloaded',new Set(['service_key','language'])],
  ['estimate_print_started',new Set(['service_key','language'])],
  ['estimate_request_opened',new Set(['service_key','language'])],
]);

function clean(event,properties={}){
  const allowed=customEvents.get(event);
  if(!allowed)return {};
  const out={};
  for(const key of allowed){
    const value=properties[key];
    if(['string','number','boolean'].includes(typeof value))out[key]=value;
  }
  return out;
}

async function send(event,properties={}){
  if(silent||(event!=='$pageview'&&!customEvents.has(event)))return;
  await post({
    event,
    distinct_id:distinctId,
    pathname:location.pathname,
    device:device(),
    ...(event==='$pageview'?origin():{}),
    properties:event==='$pageview'?{}:clean(event,properties)
  });
}

// Where the visitor came from: only the name of the other website, and the campaign name in the link.
let arrived=false;
function origin(){
  if(arrived)return {};
  arrived=true;
  const query=new URLSearchParams(location.search);
  const campaign=[query.get('utm_source'),query.get('utm_campaign')].filter(Boolean).join(' / ');
  let referrer='';
  try{referrer=new URL(document.referrer).hostname}catch{/* no referrer */}
  return {referrer:referrer===location.hostname?'':referrer,campaign};
}

function sendEngagement(pathname){
  const engagement=takeEngagement();
  if(!silent&&engagement)void post({event:'$engagement',pathname,device:device(),...engagement});
}

async function post(payload){
  try{
    await fetch(endpoint,{
      method:'POST',
      keepalive:true,
      headers:{
        'Content-Type':'application/json'
      },
      body:JSON.stringify(payload)
    });
  }catch{
    // Analytics must never block or alter the customer flow.
  }
}

function capture(event,properties={}){void send(event,properties)}
// The site also uses history calls to keep the scroll position; only a new page counts.
let lastPath='';
function pageview(){
  if(location.pathname===lastPath)return;
  if(lastPath){sendEngagement(lastPath);resetDepth()}
  lastPath=location.pathname;
  void send('$pageview');
}

window.frankiflowAnalytics=Object.freeze({capture});
pageview();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')sendEngagement(lastPath)});

if(!window.__frankiflowAnalyticsBound){
  window.__frankiflowAnalyticsBound=true;
  const originalPush=history.pushState.bind(history);
  history.pushState=(...args)=>{
    const value=originalPush(...args);
    queueMicrotask(pageview);
    return value;
  };
  const originalReplace=history.replaceState.bind(history);
  history.replaceState=(...args)=>{
    const value=originalReplace(...args);
    queueMicrotask(pageview);
    return value;
  };
  window.addEventListener('popstate',()=>queueMicrotask(pageview));
}
