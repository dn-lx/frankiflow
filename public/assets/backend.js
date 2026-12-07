// One Neon client for the whole site, shaped like the Supabase client the pages already use.
import { createClient, SupabaseAuthAdapter } from 'https://esm.sh/@neondatabase/neon-js@0.9.0-beta?bundle';
import { FRANKIFLOW_CONFIG } from './config.js';

const neon=createClient({
  auth:{adapter:SupabaseAuthAdapter(),url:`${location.origin}/neon-auth`,allowAnonymous:true},
  dataApi:{url:FRANKIFLOW_CONFIG.neonDataUrl,options:{global:{fetch:async(input,init)=>{let who='none';try{const c=JSON.parse(atob(new Headers(init?.headers).get('authorization').split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));who=c.role+' sub='+String(c.sub).slice(0,8)}catch{who='unreadable'}const r=await fetch(input,init);const t=await r.clone().text();console.info('ffdbg req',String(input).split('/rest/v1/')[1]?.slice(0,30),r.status,who,t.length);return r}}}}
});

const encodePath=path=>String(path).split('/').map(encodeURIComponent).join('/');
async function request(url,options={}){
  const {data}=await neon.auth.getSession();
  const headers={...options.headers};
  if(data.session)headers.Authorization=`Bearer ${data.session.access_token}`;
  try{
    const response=await fetch(url,{...options,headers});
    const body=await response.json().catch(()=>null);
    return response.ok?{data:body,error:null}:{data:null,error:new Error(body?.error||`Request failed (${response.status})`)};
  }catch(error){return {data:null,error}}
}

const media={
  getPublicUrl:path=>({data:{publicUrl:`${location.origin}/media/${encodePath(path)}`}}),
  upload:(path,file)=>request(`/media/${encodePath(path)}`,{method:'POST',headers:{'Content-Type':file.type},body:file}),
  async remove(paths){
    for(const path of paths){const {error}=await request(`/media/${encodePath(path)}`,{method:'DELETE'});if(error)return {data:null,error}}
    return {data:paths,error:null};
  }
};

// Neon has no change feed: reload when the visitor returns to the tab instead.
function channel(){
  const callbacks=[];
  const subscription={
    on(_type,_filter,callback){callbacks.push(callback);return subscription},
    subscribe(){document.addEventListener('visibilitychange',()=>{if(!document.hidden)callbacks.forEach(callback=>callback({}))});return subscription},
    unsubscribe(){callbacks.length=0}
  };
  return subscription;
}

export const supabase={
  auth:neon.auth,
  from:table=>neon.from(table),
  rpc:(name,args)=>neon.rpc(name,args),
  storage:{from:()=>media},
  channel,
  removeChannel:subscription=>subscription.unsubscribe(),
  functions:{invoke:(name,{body}={})=>request(`/.netlify/functions/${name}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})}
};
