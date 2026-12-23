/* Draws the Main valley between Wiesbaden and Nuremberg into the <svg> right before this script.
   Real coordinates, so the towns, the river and the A3 sit where they belong.
   Colours come from CSS variables on the svg: --m-land, --m-river, --m-route, --m-text, --m-soft, --m-dot. */
(function(){
var svg=document.currentScript.previousElementSibling;
function P(p){return [(p[0]-7.98)*242,(50.42-p[1])*376]}
function curve(list,k){
  var p=list.map(P),d='M'+p[0][0].toFixed(1)+' '+p[0][1].toFixed(1);k=k||6;
  for(var i=0;i<p.length-1;i++){
    var a=p[i-1]||p[i],b=p[i],c=p[i+1],e=p[i+2]||c;
    d+='C'+[b[0]+(c[0]-a[0])/k,b[1]+(c[1]-a[1])/k,c[0]-(e[0]-b[0])/k,c[1]-(e[1]-b[1])/k,c[0],c[1]].map(function(n){return n.toFixed(1)}).join(' ');
  }
  return d;
}
var main=[[8.27,49.99],[8.43,50.02],[8.55,50.08],[8.68,50.107],[8.78,50.115],[8.92,50.125],[9.02,50.06],[9.13,49.975],[9.16,49.84],[9.26,49.70],[9.40,49.72],[9.52,49.765],[9.59,49.86],[9.57,49.98],[9.69,50.05],[9.80,49.96],[9.92,49.80],[10.03,49.69],[10.15,49.66],[10.17,49.76],[10.20,49.88],[10.22,50.04],[10.38,50.02],[10.55,50.01],[10.72,49.95],[10.87,49.90]];
var regnitz=[[10.87,49.90],[10.99,49.80],[11.05,49.71],[11.0,49.59],[10.99,49.48],[11.08,49.452],[11.24,49.50],[11.42,49.52],[11.56,49.50]];
var rhine=[[8.40,49.42],[8.37,49.62],[8.46,49.74],[8.34,49.86],[8.27,49.99],[8.16,50.02],[7.92,49.97],[7.76,50.06]];
var road=[[8.68,50.11],[8.80,50.06],[9.0,50.01],[9.16,49.985],[9.38,49.86],[9.62,49.81],[9.88,49.755],[10.08,49.77],[10.42,49.775],[10.72,49.70],[10.98,49.62],[11.06,49.53],[11.08,49.45]];
var towns=[['Wiesbaden',8.24,50.08,'m',0,-12],['Mainz',8.27,50.0,'e',-11,16],['Darmstadt',8.65,49.87,'m',0,22],['Hanau',8.92,50.13,'s',10,-8],['Aschaffenburg',9.15,49.97,'s',12,16],['Würzburg',9.93,49.79,'m',4,-14],['Schweinfurt',10.23,50.05,'m',0,-12],['Bamberg',10.9,49.89,'s',12,2],['Erlangen',11.0,49.6,'s',14,4],['Fürth',10.99,49.48,'e',-11,2]];
var F=P([8.68,50.11]),N=P([11.08,49.45]);
function at(p){return 'cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'"'}
function city(id,p,name,r,tid,ty){return '<g id="'+id+'"><circle class="zone" '+at(p)+' r="'+r+'"/><circle class="ring" '+at(p)+' r="34"/><circle class="ring" '+at(p)+' r="34"/><circle class="dot" '+at(p)+' r="11"/><text class="cityname" x="'+p[0].toFixed(1)+'" y="'+(p[1]+ty).toFixed(1)+'" text-anchor="middle"'+(tid?' id="'+tid+'"':'')+'>'+name+'</text></g>'}
svg.setAttribute('viewBox','0 0 860 480');
svg.setAttribute('aria-label','Karte: Frankfurt am Main und Nürnberg mit dem Main');
svg.innerHTML='<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="river" d="'+curve(rhine)+'" style="stroke-width:9"/><path class="river" d="'+curve(main)+'" style="stroke-width:6.5"/><path class="river" d="'+curve(regnitz)+'" style="stroke-width:4"/></g>'
+city('cF',F,'Frankfurt am Main',78,'tF',-94+0)+city('cN',N,'Nürnberg',70,'tN',94)
+'<path class="route ground" d="'+curve(road)+'"/><path class="route" id="route" pathLength="1" d="'+curve(road)+'"/>'
+towns.map(function(t){var p=P([t[1],t[2]]);return '<g class="town'+(/Asch|Würz|Bamb|Main/.test(t[0])?'':' minor')+'"><circle '+at(p)+' r="4.5"/><text x="'+(p[0]+t[4]).toFixed(1)+'" y="'+(p[1]+t[5]+0).toFixed(1)+'" text-anchor="'+({m:'middle',s:'start',e:'end'})[t[3]]+'">'+t[0]+'</text></g>'}).join('')
+'<text class="waters" x="372" y="'+(P([9.52,49.6])[1]).toFixed(0)+'" text-anchor="middle">Main</text><circle class="citydot" '+at(F)+' r="6"/><circle class="citydot" '+at(N)+' r="6"/>'
+'<circle id="van" r="8" '+at(F)+'/>';
})();
