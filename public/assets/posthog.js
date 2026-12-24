// Page statistics go to our own Netlify function, which forwards them to PostHog.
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
  if(event!=='$pageview'&&!customEvents.has(event))return;
  const payload={
    event,
    distinct_id:distinctId,
    pathname:location.pathname,
    properties:event==='$pageview'?{}:clean(event,properties)
  };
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
  lastPath=location.pathname;
  void send('$pageview');
}

window.frankiflowAnalytics=Object.freeze({capture});
pageview();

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
