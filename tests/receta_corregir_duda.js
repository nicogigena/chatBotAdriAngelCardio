// 1.9.405, caso real (anonimizado): en "Corregir" el paciente escribió "El primer medicamento que me anotó es Salbutamol en aerosol dos cajas";
// la IA no supo cuál era y el bot reenvió la misma lista, sin decir nada.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx);
for (const f of ['Code.gs','Medicamentos.gs']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx);
vm.runInContext(`var __out=[], __ia=null, st=null;
rcIA_=function(){ return __ia; }; rcGuardar_=function(){}; botText_=function(x,t){ __out.push(t); }; botButtons_=function(x,t){ __out.push(t); return true; }; medCompletar_=function(){};
rcEstado_=function(){ return st; }; rcAtendido_=function(){ return true; };
function L(){ return [{droga:'Frevia aerosol',mg:'100 mcg',forma:'inhalador',cajas:'2',foto:'si'},{droga:'Allopurinol',mg:'100 mg',forma:'comprimidos',x_caja:'60',cajas:'1',foto:'si'},{droga:'Salbutral AC',mg:'0,5 %',forma:'inhalador',cajas:'2',foto:'si'}]; }
function __paso(t){ __out=[]; recetaChatPaso_({c:{wa_id:'x',datos:'{}'}}, t, ''); return __out.join(' || '); }`,ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b); if(A===B)ok++; else {fa++; console.log('FALLA',m,'\n got',A,'\n exp',B);} };
const R=(s)=>vm.runInContext(s,ctx);
const igual=()=>R(`__ia={items:L().map(function(x){return {droga:x.droga,mg:x.mg,forma:x.forma,x_caja:x.x_caja||'',cajas:x.cajas}})}`);
// 1) La IA no entiende y propone la duda: va la duda, no la lista
R(`st={paso:'corregir_lista',lista:L(),cola:[]}`); igual(); R(`__ia.duda='¿El Salbutamol en aerosol es el 1 (Frevia aerosol) o el 3 (Salbutral AC)?'`);
let o=R(`__paso('El primer medicamento que me anotó es Salbutamol en aerosol dos cajas')`);
eq(o,'¿El Salbutamol en aerosol es el 1 (Frevia aerosol) o el 3 (Salbutral AC)?','la duda de la IA, sin reenviar la lista');
eq(R('st.paso'),'corregir_lista','sigue esperando la corrección');
// 2) Contesta y se entiende: cambia y vuelve el resumen
R(`__ia={items:[{droga:'Salbutamol',mg:'100 mcg',forma:'inhalador',cajas:'2'},{droga:'Allopurinol',mg:'100 mg',forma:'comprimidos',x_caja:'60',cajas:'1'},{droga:'Salbutral AC',mg:'0,5 %',forma:'inhalador',cajas:'2'}]}`);
o=R(`__paso('el 1')`);
eq(/Esta es su solicitud de recetas:\n1\. Salbutamol/.test(o),true,'con la respuesta, el resumen corregido');
eq(R('!!st.dudaN'),false,'y se olvida la duda');
// 3) Sin duda de la IA: pregunta fija
R(`st={paso:'corregir_lista',lista:L(),cola:[]}`); igual();
o=R(`__paso('cambie el aerosol')`);
eq(/^No entendí qué cambiar\. Dígame el número/.test(o),true,'sin duda: la pregunta fija');
// 4) Segunda vez sin entender: va a Natalia como lo dijo, con el resumen
o=R(`__paso('el aerosol que le dije')`);
eq(/^No pude hacer ese cambio, pero se lo paso a Natalia tal como me lo dijo\.[\s\S]*¿Está bien así\?/.test(o),true,'la segunda vez sigue, con aviso');
eq(R('st.notas'),['el aerosol que le dije'],'el pedido textual queda para el mail de Natalia');
// 5) Camino de siempre: un cambio claro no pregunta nada
R(`st={paso:'corregir_lista',lista:L(),cola:[]}`); R(`__ia={items:[{droga:'Frevia aerosol',mg:'100 mcg',forma:'inhalador',cajas:'3'},{droga:'Allopurinol',mg:'100 mg',forma:'comprimidos',x_caja:'60',cajas:'1'},{droga:'Salbutral AC',mg:'0,5 %',forma:'inhalador',cajas:'2'}]}`);
o=R(`__paso('del primero son 3 cajas')`);
eq(/^Esta es su solicitud de recetas:\n1\. Frevia aerosol 100 mcg[^\n]*3/.test(o),true,'cambio claro: resumen directo');
console.log(ok+' ok, '+fa+' fallas');
