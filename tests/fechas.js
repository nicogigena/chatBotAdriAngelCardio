const fs=require('fs'),vm=require('vm');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},Utilities:{formatDate:(d)=>d.toISOString()}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
const L=['6-9- 45','16 /09/1947','26 05 01955',"28 - 02 - '56",'15/021/960','O5/08/1965','18s septiembre 1945','2 /8 54','22/05/2948','80456','02/01946','28/07/194778','H',''].map(x=>x.replace(/\r/,''));
let ok=0; const raros=[];
L.forEach(x=>{ const r=vm.runInContext('fechaNorm_('+JSON.stringify(x)+')',ctx); const std=/^\d{2}\/\d{2}\/\d{4}$/.test(x.trim()); if(std && r===x.trim()) ok++; else raros.push([x,r]); });
console.log('estándar ok:',ok,'de',L.length); raros.forEach(([x,r])=>console.log(JSON.stringify(x).padEnd(24),'->',JSON.stringify(r)));
