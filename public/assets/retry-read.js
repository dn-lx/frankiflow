// The Neon Data API sometimes runs a request without the user's identity. Row security then
// answers with no rows and no error, so an empty or failed answer is asked again.
export async function retryRead(query,{attempts=3,delay=700}={}){
  let result;
  for(let attempt=0;attempt<attempts;attempt++){
    if(attempt)await new Promise(resolve=>setTimeout(resolve,delay*attempt));
    result=await query();
    const {data,error}=result;
    if(!error&&data&&(!Array.isArray(data)||data.length))break;
  }
  return result;
}
