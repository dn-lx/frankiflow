// Anonymous access to the Neon Data API, without loading the full client.
import { FRANKIFLOW_CONFIG } from './config.js';

const anonymousToken=()=>fetch('/neon-auth/token/anonymous').then(r=>r.ok?r.json():Promise.reject(new Error('No anonymous token'))).then(body=>body.token);

// Reads share a token for a minute: long enough for one page load, short enough never to be expired.
let token,tokenUntil=0;
function readToken(){
  if(Date.now()>tokenUntil){tokenUntil=Date.now()+60_000;token=anonymousToken();token.catch(()=>{tokenUntil=0});}
  return token;
}
export async function publicSelect(table,query){
  return fetch(`${FRANKIFLOW_CONFIG.neonDataUrl}/${table}?${query}`,{headers:{Authorization:`Bearer ${await readToken()}`}});
}

// A visitor may submit long after the page loaded, so a write asks for a fresh token.
export async function publicInsert(table,row){
  return fetch(`${FRANKIFLOW_CONFIG.neonDataUrl}/${table}`,{method:'POST',headers:{Authorization:`Bearer ${await anonymousToken()}`,'Content-Type':'application/json'},body:JSON.stringify(row)});
}
