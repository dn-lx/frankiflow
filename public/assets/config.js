function applyFrankiFlowFavicon(){
  let icon=document.querySelector('link[rel~="icon"]');
  if(!icon){icon=document.createElement('link');icon.rel='icon';document.head.append(icon)}
  icon.href='/assets/frankiflow-favicon-32.png?v=20260911d';
  icon.type='image/png';
  icon.sizes='32x32';
}

if(typeof document!=='undefined'){
  applyFrankiFlowFavicon();
  setTimeout(applyFrankiFlowFavicon,0);
}

export const FRANKIFLOW_CONFIG = Object.freeze({
  neonDataUrl: '', // filled in by scripts/inject-config.mjs during the Netlify build
  mediaBucket: 'frankiflow-media',
  defaultPhone: '+49 176 62493041',
  defaultEmail: 'info@frankiflow.de',
  defaultWhatsApp: 'https://wa.link/9knp7y',
  serviceArea: 'Frankfurt am Main, Nürnberg & Umgebung'
});
