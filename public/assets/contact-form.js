// Homepage contact form. Imports same-origin modules only: the database client comes from a CDN,
// and without this handler the browser would submit the form itself and lose the enquiry.
import { FRANKIFLOW_CONFIG } from './config.js';
import { publicInsert } from './public-rest.js';
import { getLanguage, tr } from './site-i18n.js';

async function sendEnquiry(e){
  const form=e.target;if(form.id!=='quoteForm')return;
  e.preventDefault();
  const notice=form.querySelector('#quoteNotice');if(!notice)return;
  notice.className='notice hidden';const fd=new FormData(form);const quoteId=crypto.randomUUID();
  const payload={id:quoteId,service_key:fd.get('service_key')||'general',frequency_key:null,area_sqm:null,contract_months:null,window_sqm:0,equipment_by_frankiflow:false,deep_cleaning:false,estimated_monthly:null,customer_name:fd.get('customer_name'),customer_email:fd.get('customer_email'),customer_phone:fd.get('customer_phone')||'',postcode:fd.get('postcode')||'',company_name:fd.get('company_name')||'',message:fd.get('message')||'',privacy_accepted:fd.get('privacy_accepted')==='on',status:'new'};
  if(!payload.privacy_accepted){notice.textContent=tr('Bitte stimmen Sie der Datenschutzerklärung zu.','Please Accept the Privacy Policy.');notice.className='notice error';return}
  const btn=form.querySelector('button[type=submit]'),old=btn?.innerHTML;if(btn){btn.disabled=true;btn.textContent=tr('Wird gesendet …','Sending …')}
  const saved=await publicInsert('frankiflow_quote_requests',payload).then(response=>response.ok,()=>false);
  if(btn){btn.disabled=false;btn.innerHTML=old||tr('Anfrage senden','Send Enquiry')}
  if(!saved){notice.innerHTML=tr(`Die Online-Anfrage konnte nicht gesendet werden. Schreiben Sie uns bitte direkt an <a href="mailto:${FRANKIFLOW_CONFIG.defaultEmail}">${FRANKIFLOW_CONFIG.defaultEmail}</a>.`,`The Online Enquiry could not be sent. Please email us directly at <a href="mailto:${FRANKIFLOW_CONFIG.defaultEmail}">${FRANKIFLOW_CONFIG.defaultEmail}</a>.`);notice.className='notice error';return}
  try{
    const endpoint='/.netlify/functions/frankiflow-email';
    const headers={'Content-Type':'application/json'};
    const common={quote_request_id:quoteId,customer_email:payload.customer_email,language:getLanguage()};
    const results=await Promise.allSettled([
      fetch(endpoint,{method:'POST',headers,body:JSON.stringify({event_type:'admin_enquiry',source:'website',...common})}),
      fetch(endpoint,{method:'POST',headers,body:JSON.stringify({event_type:'enquiry_received',source:'website',...common})})
    ]);
    const admin=results[0],customer=results[1];
    const adminFailed=admin.status==='rejected'||!admin.value?.ok;
    if(adminFailed){
      const detail=admin.status==='rejected'?String(admin.reason||''):await admin.value.text();
      console.error('FrankiFlow admin enquiry email failed',detail);
      notice.textContent=tr('Ihre Anfrage wurde gespeichert, aber die E-Mail an FrankiFlow konnte nicht versendet werden. Bitte schreiben Sie uns zusätzlich an info@frankiflow.de.','Your enquiry was saved, but the notification email to FrankiFlow could not be sent. Please also email info@frankiflow.de.');
      notice.className='notice error';
      return;
    }
    if(customer.status==='rejected'||!customer.value?.ok)console.warn('Customer confirmation email failed',customer.status==='rejected'?customer.reason:await customer.value.text());
    window.frankiflowAnalytics?.capture('enquiry_submitted',{source:'homepage',service_key:payload.service_key,language:getLanguage()});
    form.reset();notice.textContent=tr('Vielen Dank! Ihre Anfrage ist eingegangen. Eine Bestätigung wurde per E-Mail gesendet. Wir melden uns so schnell wie möglich persönlich bei Ihnen.','Thank You! We received your Enquiry. A Confirmation was sent by Email and we will contact you personally as soon as possible.');notice.className='notice';
  }catch(err){
    console.error('FrankiFlow enquiry email failed',err);
    notice.textContent=tr('Ihre Anfrage wurde gespeichert, aber die E-Mail an FrankiFlow konnte nicht versendet werden. Bitte schreiben Sie uns zusätzlich an info@frankiflow.de.','Your enquiry was saved, but the notification email to FrankiFlow could not be sent. Please also email info@frankiflow.de.');
    notice.className='notice error';
  }
}

document.addEventListener('submit',sendEnquiry);
