try{
  await import('./admin-base.js');
  await import('./admin-logo-size.js');
  await import('./admin-cms-v2.js');
  await import('./admin-statistics.js');
}catch(error){
  // Without this the page would wait for ever when the connection library cannot be loaded.
  console.error(error);
  const en=document.documentElement.lang==='en',login=document.querySelector('#loginView');
  const notice=document.querySelector(login.classList.contains('hidden')?'#setupNotice':'#loginNotice');
  login.classList.remove('checking');
  notice.textContent=en?'The admin could not be loaded. Please reload the page.':'Die Verwaltung konnte nicht geladen werden. Bitte laden Sie die Seite neu.';
  notice.className='notice error';
}
