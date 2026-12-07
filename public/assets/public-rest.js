// Anonymous read from the Neon Data API, without loading the full client.
import { FRANKIFLOW_CONFIG } from './config.js';

let token;
export async function publicSelect(table,query){
  token??=fetch('/neon-auth/token/anonymous').then(r=>r.ok?r.json():Promise.reject(new Error('No anonymous token'))).then(body=>body.token);
  return fetch(`${FRANKIFLOW_CONFIG.neonDataUrl}/${table}?${query}`,{headers:{Authorization:`Bearer ${await token}`}});
}
