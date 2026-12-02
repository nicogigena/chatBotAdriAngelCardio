const fs=require('fs'),vm=require('vm');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
const rows=JSON.parse(fs.readFileSync('/tmp/medidas.json','utf8')); const vistos={};
rows.forEach(([p,a])=>{ for (const [c,x] of [['peso',p],['altura',a]]) { if(!x||vistos[c+x])continue; vistos[c+x]=1; ctx.__c=c; ctx.__x=x; const r=vm.runInContext('medidaParse_(__c,__x)',ctx); if (process.argv[2]||r.nota||!r.v) console.log(c.padEnd(6), JSON.stringify(x).padEnd(36),'->',JSON.stringify(r.v).padEnd(14), r.nota); }});
