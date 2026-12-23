// Show/Hide button for every password field on the page.
import { tr } from './site-i18n-base.js';

for(const input of document.querySelectorAll('input[type=password]')){
  const button=document.createElement('button');
  button.type='button';
  button.className='password-toggle';
  const render=()=>{
    const shown=input.type==='text';
    button.textContent=shown?tr('Verbergen','Hide'):tr('Anzeigen','Show');
    button.setAttribute('aria-pressed',String(shown));
    button.setAttribute('aria-label',shown?tr('Passwort verbergen','Hide password'):tr('Passwort anzeigen','Show password'));
  };
  render();
  button.addEventListener('click',()=>{input.type=input.type==='password'?'text':'password';render()});
  input.form?.addEventListener('submit',()=>{input.type='password';render()});
  window.addEventListener('frankiflow:language',render);
  const wrap=document.createElement('div');
  wrap.className='password-field';
  input.replaceWith(wrap);
  wrap.append(input,button);
}
