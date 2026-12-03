// 1.9.369: el paciente siguió escribiendo mientras la IA pensaba (Meta tardó 24 s en aceptar un envío). Antes salía la respuesta vieja, que no
// tenía en cuenta lo nuevo, y después otra. Ahora la vieja se descarta y el turno del mensaje nuevo contesta todo junto.
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const store={};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({}),setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>{store[k]=String(v);},remove:k=>{delete store[k];}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'2026-12-02 10:00')}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`sheet_=function(){return __h;}; prop_=function(){return '';}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
var __env=[], __resp=[], __log=[];
reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaLlamar_=function(){return __resp.shift();}; api_=function(p){ __env.push(p); return {ok:true,id:'w'}; }; logMsg_=function(){}; notify_=function(){};
guardarSolicitud_=function(){}; guardarPaciente_=function(){}; logError_=function(w,o,a){__log.push(o+':'+a);}; txt_=function(k){return k;}; excedeMensajes_=function(){return false;};
iaHistorial_=function(){return [{role:'user',content:'Hola, quiero pedir una orden para una ecografía'}];};
var C={c:{wa_id:'5491100000005',estado:'bot',consentimiento:'si',tramite:'',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const resp={respuesta:'¿Quién le indicó la ecografía?',tramite:'estudios',datos:{tipo_estudio:'Otro estudio',estudio_detalle:'ecografía'},listo:false,derivar:false,pedidos:[],notas_ficha:''};
const turno=(mid)=>{ R(`__env.length=0; __log.length=0; C.c.tramite=''; C.c.datos='{}'; delete C.c._datos; delete C._mid; ${mid?`C._mid='${mid}';`:''} __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return [R('__env.length'),R('C.c.tramite'),R('__log.filter(function(x){return /rehecho/.test(x);}).length')]; };

// el caso: mientras la IA pensaba la respuesta al mensaje A, llegó B con su propio turno
store['ult_5491100000005']='B'; store['iap_5491100000005']='B';
eq(turno('A'),[0,'',1],'llegó otro mensaje con su turno: no se manda ni se anota nada, contesta el turno de B');
eq(turno('B'),[1,'estudios',0],'el turno del mensaje nuevo contesta normal');
// después de B mandó un "gracias" (se contesta con 👍, sin turno de IA): nadie más contestaría, así que la respuesta sale
store['ult_5491100000005']='C';
eq(turno('A'),[1,'estudios',0],'si lo último no pasa por la IA, la respuesta sale igual');
// camino de siempre: no escribió nada más
store['ult_5491100000005']='A'; store['iap_5491100000005']='A';
eq(turno('A'),[1,'estudios',0],'sin mensajes nuevos: sale normal');
// desde el hub ("que responda el bot") no se mira
store['ult_5491100000005']='B'; store['iap_5491100000005']='B';
eq(turno(''),[1,'estudios',0],'turno desde el hub: sale siempre');
// diferirIA_ deja la marca del último mensaje con turno
R(`var X={c:{wa_id:'5491100000006'},mid:'Z9',pendientes:[]}; diferirIA_(X);`);
eq(store['iap_5491100000006'],'Z9','diferirIA_ anota el mensaje que tiene turno propio');
console.log(ok+' ok, '+fail+' fallas');
