// Runs the callback once when the visitor comes back to the tab.
// Browsers fire both "focus" and "visibilitychange" for one return, so the two are merged.
export function onReturn(callback,{win=window,doc=document,delay=200}={}){
  let timer=null;
  const queue=()=>{
    if(doc.visibilityState!=='visible')return;
    clearTimeout(timer);
    timer=setTimeout(callback,delay);
  };
  win.addEventListener('focus',queue);
  doc.addEventListener('visibilitychange',queue);
}
