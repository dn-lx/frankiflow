// Small shared pieces of the admin: language, toasts, confirmation, unsaved changes.
import { getLanguage } from './site-i18n-base.js';

const ATTRS={enPh:'placeholder',enLabel:'aria-label'};
/** German is in the page; the English text of an element is in data-en (data-en-ph, data-en-label for attributes). */
export function applyText(root=document){
  const en=getLanguage()==='en';
  if(root===document)document.documentElement.lang=en?'en':'de';
  for(const el of root.querySelectorAll('[data-en]')){
    el.dataset.de??=el.textContent;
    el.textContent=en?el.dataset.en:el.dataset.de;
  }
  for(const [key,attr] of Object.entries(ATTRS)){
    for(const el of root.querySelectorAll(key==='enPh'?'[data-en-ph]':'[data-en-label]')){
      el.dataset[key+'De']??=el.getAttribute(attr);
      el.setAttribute(attr,en?el.dataset[key]:el.dataset[key+'De']);
    }
  }
  for(const button of document.querySelectorAll('[data-lang]')){
    const active=button.dataset.lang===getLanguage();
    button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));
  }
}

export function toast(message,isError=false){
  const el=document.createElement('div');
  el.className='toast'+(isError?' error':'');el.textContent=message;
  document.querySelector('#toasts').append(el);
  setTimeout(()=>{el.classList.add('leaving');setTimeout(()=>el.remove(),400)},isError?7000:3200);
}

export function confirmAction({title,text,action}){
  const dialog=document.querySelector('#confirmDialog');
  dialog.querySelector('h3').textContent=title;
  dialog.querySelector('p').textContent=text;
  dialog.querySelector('[value=yes]').textContent=action;
  dialog.returnValue='no';
  dialog.showModal();
  return new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue==='yes'),{once:true}));
}

// Areas with changes that are not saved yet; leaving the page then asks first.
const dirty=new Set();
export const isDirty=name=>dirty.has(name);
export function setDirty(name,value){
  if(value)dirty.add(name);else dirty.delete(name);
  document.querySelector(`[data-dirty-area="${name}"]`)?.classList.toggle('dirty',value);
}
window.addEventListener('beforeunload',event=>{if(dirty.size)event.preventDefault()});
