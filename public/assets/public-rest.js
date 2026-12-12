// Anonymous access to the Neon Data API, without loading the full client.
import { FRANKIFLOW_CONFIG } from './config.js';

const anonymousToken=()=>fetch('/neon-auth/token/anonymous').then(r=>r.ok?r.json():Promise.reject(new Error('No anonymous token'))).then(body=>body.token);

let token;
export async function publicSelect(table,query){
  token??=anonymousToken();
  return fetch(`${FRANKIFLOW_CONFIG.neonDataUrl}/${table}?${query}`,{headers:{Authorization:`Bearer ${await token}`}});
}

// A visitor may submit long after the page loaded, so a write asks for a fresh token.
export async function publicInsert(table,row){
  return fetch(`${FRANKIFLOW_CONFIG.neonDataUrl}/${table}`,{method:'POST',headers:{Authorization:`Bearer ${await anonymousToken()}`,'Content-Type':'application/json'},body:JSON.stringify(row)});
}
