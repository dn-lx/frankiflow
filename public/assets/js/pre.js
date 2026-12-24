// Runs before the first paint: marks scripting as available and covers a fresh home page until the opening starts.
(function(d){d.classList.add('js');
var home=/^\/(en\/)?(index\.html)?$/.test(location.pathname);
if(home&&!location.hash&&!matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('will-intro');setTimeout(function(){d.classList.remove('will-intro')},6000)}
})(document.documentElement);
