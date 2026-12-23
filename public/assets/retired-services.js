// Services FrankiFlow no longer offers. Their stored prices, checklists and enquiries stay in the database,
// but no page, calculator or admin form shows them.
const RETIRED=new Set(['wohnung']);
export const isRetired=key=>RETIRED.has(key);
export function withoutRetired(settings){
 if(!settings?.services)return settings;
 return {...settings,services:Object.fromEntries(Object.entries(settings.services).filter(([key])=>!isRetired(key)))};
}
// The stored FAQ still lists the retired service between two others; any other wording is left as it is.
export const withoutRetiredText=value=>typeof value==='string'?value.replace(/(Büroreinigung, )Wohnungsreinigung, /g,'$1').replace(/(office cleaning, )home cleaning, /gi,'$1'):value;
