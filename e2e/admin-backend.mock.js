// Stands in for /assets/backend.js in the admin tests: same calls, data in memory, every write recorded.
const day=n=>new Date(Date.now()-n*864e5).toISOString();
const lead=(id,name,status,days,extra={})=>({id,customer_name:name,customer_email:`${id}@example.com`,customer_phone:'+49 69 1234567',postcode:'60311',service_key:'buero',frequency_key:'weekly',area_sqm:120,contract_months:12,window_sqm:0,equipment_by_frankiflow:false,deep_cleaning:false,estimated_monthly:480,company_name:'',message:'',status,created_at:day(days),...extra});
const months={1:0,3:2,6:4,9:6,12:8,24:12};
const services={buero:{label:'Büroreinigung',base_1m:39,enabled:true},wohnung:{label:'Alte Leistung',base_1m:35,enabled:true},airbnb:{label:'Airbnb',base_1m:45,enabled:true},treppenhaus:{label:'Treppenhaus',base_1m:35,enabled:true},grundreinigung:{label:'Grundreinigung',base_1m:90,enabled:true},objektbetreuung:{label:'Objektbetreuung',base_1m:60,enabled:false}};
const config={service_settings:{services,gradient_per_sqm:0.35,minimum_cleaning_charge:49},contract_settings:{months:[1,3,6,9,12,24],base_reduction_pct:months},frequency_settings:{options:[{key:'weekly',label:'1× pro Woche',label_en:'Once a week'}]},window_settings:{enabled:true,base:20,gradient_per_sqm:2.5,minimum:39,contract_reduction_pct:months},deep_cleaning_settings:{enabled:true,label:'Grundreinigung',surcharge_pct:40},equipment_settings:{enabled:true,base:10,gradient_per_sqm:0.02},promotion_settings:{enabled:true,label:'Neukunden',first_month_discount_pct:10},vat_settings:{enabled:true,rate_pct:19,customer_pays_default:false},meta_settings:{brand:'FrankiFlow'}};
const checklist=(service_key,label_de,label_en)=>({service_key,label_de,label_en,sections:[{title_de:'Böden',title_en:'Floors',optional:false,items:[{de:'Saugen',en:'Vacuum'},{de:'Wischen',en:'Mop'}]},{title_de:'Küche',title_en:'Kitchen',optional:true,items:[{de:'Kühlschrank innen',en:'Inside the fridge'}]}]});
const photo=(id,file,title,category)=>({id,title,alt_text:title,category,active:true,storage_path:`img/${file}-800.webp`,sort_order:0});
const tables={
  pricing_admin_users:[{user_id:'u1',email:'info@frankiflow.de',active:true,role:'admin'}],
  frankiflow_site_settings:[{id:1,hero_eyebrow:'Gebäudereinigung in Frankfurt',hero_title:'Sauberkeit, die man sieht.',hero_title_en:'Cleanliness you can see.',hero_subtitle:'Für Büros und Treppenhäuser.',email:'info@frankiflow.de',phone:'+49 69 1234567',hero_title_size_px:64,header_logo_width_px:120,header_height_px:100,hero_image_path:'img/desk-800.webp',section_visibility:{process:false,why:true},about_eyebrow:'Über uns',about_sections:[{heading_de:'Anfang',heading_en:'Start',body_de:'Text',body_en:'Text'}],faq_items:[{question_de:'Was bieten Sie an?',question_en:'What do you offer?',answer_de:'Büroreinigung, Wohnungsreinigung, Treppenhausreinigung.',answer_en:'Office cleaning, home cleaning, stairwell cleaning.'}]}],
  frankiflow_gallery:[photo('p1','desk','Büro am Morgen','office'),photo('p2','stairwell','Treppenhaus','staircase'),photo('p3','living','Altes Foto','home'),photo('p4','atrium','Atrium','general')],
  pricing_config:Object.entries(config).map(([key,value],id)=>({id,key,value,is_public:true})),
  frankiflow_checklists:[checklist('buero','Büroreinigung','Office cleaning'),checklist('wohnung','Alte Leistung','Old service'),checklist('airbnb','Airbnb','Airbnb'),checklist('windows','Fenster','Windows'),checklist('objektbetreuung','Objektbetreuung','Property care')],
  frankiflow_quote_requests:[lead('l1','Anna Beispiel','new',1,{company_name:'Beispiel GmbH',message:'Bitte montags vor 8 Uhr.\nDanke!',window_sqm:30,deep_cleaning:true}),lead('l2','<b>Ben</b> Muster','new',3,{service_key:'treppenhaus',estimated_monthly:210}),lead('l3','Clara Probe','contacted',9),lead('l4','David Test','won',16),lead('l5','Eva Alt','archived',30,{service_key:'wohnung',estimated_monthly:null}),lead('l6','Finn Neu','lost',44)]
};
const writes=window.__writes=[];
let session=sessionStorage.mockSession?{user:{id:'u1',email:'info@frankiflow.de'}}:null;
const reply=async(data,error=null)=>({data,error});
function from(table){
  const filters=[];let op='select',value,single=false;
  const run=async()=>{
    const rows=tables[table],match=rows.filter(row=>filters.every(([k,v])=>row[k]===v));
    if(op!=='select'){
      if(window.__failWrites)return reply(null,{message:'permission denied'});
      writes.push({table,op,value:value===undefined?undefined:structuredClone(value),filters});
      if(op==='update')match.forEach(row=>Object.assign(row,value));
      if(op==='upsert'){const row=rows.find(x=>x.key===value.key);if(row)Object.assign(row,value);else rows.push(value)}
      if(op==='insert')rows.push({id:'new',active:true,...value});
      if(op==='delete')tables[table]=rows.filter(row=>!match.includes(row));
      if(op==='upsert')return reply(structuredClone(value));
    }
    return reply(structuredClone(single?match[0]??null:match));
  };
  const query={select:()=>query,order:()=>query,limit:()=>query,eq:(k,v)=>(filters.push([k,v]),query),maybeSingle:()=>(single=true,query),single:()=>(single=true,query),then:(ok,no)=>run().then(ok,no)};
  for(const name of ['update','upsert','insert','delete'])query[name]=v=>(op=name,value=v,query);
  return query;
}
export const db={
  auth:{
    getSession:()=>reply({session}),
    signInWithPassword:async({email,password})=>{
      if(password!=='correct')return reply({},{message:'Invalid email or password'});
      session={user:{id:'u1',email}};sessionStorage.mockSession='1';return reply({session,user:session.user});
    },
    signOut:async()=>{session=null;delete sessionStorage.mockSession;return reply(null)}
  },
  from,rpc:()=>reply(null),functions:{invoke:()=>reply(null)},
  storage:{from:()=>({getPublicUrl:path=>({data:{publicUrl:'/assets/'+path}}),upload:async path=>{writes.push({table:'storage',op:'upload',value:path});return reply({path})},remove:async paths=>{writes.push({table:'storage',op:'remove',value:paths});return reply(null)}})}
};
// Visitor statistics: numbers for develop, nothing yet for the live site.
db.functions.invoke=async(name,{body}={})=>{
  if(name!=='statistics')return reply(null);
  (window.__statistics??=[]).push(body);
  const empty={seconds:{},clicks:{},points:{}},iso=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10);
  if(body.site==='main')return reply({total:{},previous:{visitors:0,views:0,seconds:0,single:0},days:[],active:0,first:null,heat:{desktop:empty,tablet:empty,phone:empty}});
  const days=Array.from({length:body.days},(_,i)=>({date:iso(body.days-1-i),visitors:3+i*7%11,views:8+i*13%23}));
  const heat={seconds:{start:310,seq:140,leistungen:260,wipe:40,nums:35,preis:120,ablauf:60,about:75,einsatzgebiet:50,faq:95,kontakt:180,foot:20},clicks:{mast:22,start:31,leistungen:27,preis:19,faq:24,kontakt:14,foot:5,panel:6},points:{'mast:17:20':9,'mast:12:18':13,'start:3:31':22,'start:7:31':9,'leistungen:5:12':12,'leistungen:9:20':8,'leistungen:14:27':7,'preis:4:28':19,'faq:10:8':9,'faq:11:14':15,'kontakt:14:30':14,'foot:5:20':5}};
  return reply({
    total:{visitors:168,views:402,single:61,seconds:14400,pages:{'/':190,'/calculator/':96,'/bueroreinigung-frankfurt/':61,'/en/':55},entries:{'/':120,'/en/':30,'/bueroreinigung-frankfurt/':18},pageSeconds:{'/':7600,'/calculator/':5200,'/en/':1600},
      hours:{7:12,8:31,9:44,10:52,11:40,12:28,14:39,16:47,18:55,20:36,21:18},sources:{Google:81,direct:46,WhatsApp:18,MyHammer:14,'gelbeseiten.de':9},campaigns:{'flyer / herbst':7},countries:{DE:141,AT:12,CH:8,LK:7},regions:{'Hessen, DE':88,'Bayern, DE':41},cities:{'Frankfurt am Main, DE':72,'Nuremberg, DE':33,'Offenbach, DE':16,'Vienna, AT':12,'Zurich, CH':8,'Colombo, LK':7,'Darmstadt, DE':6,'Mainz, DE':5},
      devices:{phone:97,desktop:60,tablet:11},browsers:{Safari:74,Chrome:69,'Samsung Internet':14,other:11},systems:{'iPhone / iPad':70,Android:41,Windows:39,macOS:18},languages:{de:131,en:29,si:8},events:{enquiry_submitted:9,estimate_pdf_downloaded:5},buttons:{WhatsApp:21,'Preis berechnen':34,'Kontakt aufnehmen':17},depth:{25:350,50:260,75:171,100:88}},
    previous:{visitors:140,views:420,seconds:10900,single:58},days,active:2,first:days[0].date,
    heat:body.page==='/'?{desktop:heat,tablet:empty,phone:heat}:{desktop:empty,tablet:empty,phone:empty}
  });
};
