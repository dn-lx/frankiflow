// Show/Hide button for every password field on the page.
for(const input of document.querySelectorAll('input[type=password]')){
  const button=document.createElement('button');
  button.type='button';
  button.className='password-toggle';
  const render=shown=>{
    button.textContent=shown?'Verbergen':'Anzeigen';
    button.setAttribute('aria-pressed',String(shown));
    button.setAttribute('aria-label',shown?'Passwort verbergen':'Passwort anzeigen');
  };
  render(false);
  button.addEventListener('click',()=>{const shown=input.type==='password';input.type=shown?'text':'password';render(shown)});
  input.form?.addEventListener('submit',()=>{input.type='password';render(false)});
  const wrap=document.createElement('div');
  wrap.style.position='relative';
  input.replaceWith(wrap);
  wrap.append(input,button);
  input.style.paddingRight='110px';
  button.style.cssText='position:absolute;right:6px;top:50%;transform:translateY(-50%);min-height:36px;padding:0 12px;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;font-size:14px;font-weight:700;cursor:pointer;text-decoration:underline';
}
