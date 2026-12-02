const fs=require('fs'),vm=require('vm');
let rows;
const mk=()=>{rows=[['nro_afiliado','par','nombre_apellido','fecha_ficha','faltan','info','sexo','peso','mail','telefonos'],
 ['147983322872','00','IBARRA LENZ TOMAS','2025-03-01','peso, sexo','','', '', 'c@x.com',''],
 ['014798332872','00','Tomas Ibarra Lenz','2026-11-27','','cargada por el bot','Masculino','83 kg','','5491192789369'],
 ['150000000001','00','Otra','2026-01-01','','','F','60','','']];};
const sheet={getLastRow:()=>rows.length,getDataRange:()=>({getValues:()=>rows.map(r=>r.slice())}),getRange:(r,c,n,m)=>({setNumberFormat(){return this;},setValue(v){rows[r-1][c-1]=v;return this;},setValues(vv){vv.forEach((x,i)=>{rows[r-1+i]=x.slice();});return this;}}),deleteRow:r=>rows.splice(r-1,1)};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
ctx.__sh=sheet; vm.runInContext("ss_=function(){return {getSheetByName:function(){return __sh;}};}; catalogo_=function(){return {ficha_clinica:{campos:[{campo:'sexo',obl:true},{campo:'peso',obl:true}]}};};",ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
mk(); eq(vm.runInContext("moverFicha_('014798332872','147983322872')",ctx),'unida','une');
eq(rows.length,3,'borra la del número viejo');
const r=rows.find(x=>x[0]==='147983322872'); eq([r[4],r[6],r[7],r[8],r[9],r[3]],['','Masculino','83 kg','c@x.com','5491192789369','2026-11-27'],'queda completa con lo del bot y lo del formulario');
mk(); rows.splice(1,1); eq(vm.runInContext("moverFicha_('014798332872','147983322872')",ctx),'movida','sin ficha con el nuevo: cambia el número'); eq(rows[1][0],'147983322872','número nuevo');
mk(); eq(vm.runInContext("moverFicha_('999999999999','147983322872')",ctx),'','sin ficha vieja: nada');
console.log(ok+' ok, '+f+' fallas');
