// 1.9.553 (examen de recetas, Nico 19/12): "fotos de la charla: The number of rows in the range must be at least 1". Sin ningún mensaje desde que
// empezó la charla, filaDesde_ da last + 1 y getRange se llamaba con 0 filas. Ahora rcFotosSesion_ devuelve [] sin leer.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
// hoja Mensajes en memoria que se queja como Sheets si se pide un rango sin filas
R(`var __filas=[['ts','wa','dir','x','tipo','x','x','x','media'],[1000,'5491100000000','in','','image','','','','m1'],[2000,'5491100000000','in','','text','','','','']];
sheet_=function(){ return { getLastRow:function(){return __filas.length;}, getRange:function(r,c,n,m){ if(!(n>=1)) throw new Error('The number of rows in the range must be at least 1.'); return { getValues:function(){ return __filas.slice(r-1,r-1+n).map(function(x){return x.slice(c-1,c-1+(m||1));}); } }; } }; };`);
eq(R(`rcFotosSesion_({wa_id:'5491100000000',sesion_ts:5000})`),[],'nada desde el inicio de la charla: lista vacía, sin error');
eq(R(`rcFotosSesion_({wa_id:'5491100000000',sesion_ts:500})`),['m1'],'camino feliz: la foto de la charla');
console.log(ok+" ok, "+fail+" mal"); if(fail) process.exitCode=1;
