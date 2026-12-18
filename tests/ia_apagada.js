// 1.9.537 (A77, caso real del 18/12): el tope de gasto apagó la IA a las 14:16 y en Errores no quedó nada. Ahora queda ia_apagada, una vez por chat y por hora.
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const props={GEMINI_KEY:'x',ANTHROPIC_KEY:'x'}, store={};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,__props:props,__store:store,
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put(k,v){store[k]=v;},remove(k){delete store[k];}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,getProperties:()=>props,setProperty(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'2',H:'10',m:'0'}[f]||'2026-12-08 10:00')}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`sheet_=function(){return __h;}; prop_=function(k){return __props[k]||'';}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
var __s=[], __hist=[], __ia=0, __sis='';
registrarGemini_=function(){}; guardarAdjunto_=function(){}; notify_=function(){}; logMsg_=function(){}; excedeMensajes_=function(){return false;}; logError_=function(){};
actualizarTextoMsg_=function(id,t){ __hist[__hist.length-1]={role:'user',content:t}; }; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;}; reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';};
clasificarFoto_=function(){return 'credencial';}; leerAfiliadoFoto_=function(){return '15000000000100';};
api_=function(p){ var t=p.text?p.text.body:(p.interactive?p.interactive.body.text:''); __s.push(t); __hist.push({role:'assistant',content:t}); return {ok:true,id:'w'}; };
validarAfiliado_=function(id){id.verif_afiliado='OK';return 'ok';}; guardarPaciente_=function(){}; guardarSolicitud_=function(){}; iaHistorial_=function(){return __hist.slice();};
fichaPendiente_=function(){return {pre:{},planilla:false};}; fichaVincular_=function(){return '';}; fichaSync_=function(){return null;};
iaLlamar_=function(w,m,sis){ __ia++; __sis=JSON.stringify(sis); return {respuesta:'¿En qué le puedo ayudar?',listo:false,derivar:false,tramite:'',datos:{}}; };
var C; function nuevo(){ __s=[]; __hist=[]; __ia=0; for (var k in __store) delete __store[k];
  C={c:{wa_id:'5491100000010',estado:'bot',consentimiento:'si',tramite:'',datos:JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Paciente De Prueba'}}),ultimo_ts:Date.now(),sesion_ts:1,ia_turnos:1},pendientes:null,mid:'m1'}; }
function foto(){ __hist.push({role:'user',content:'[envió una foto]'}); onInbound_(C,{timestamp:'1',id:'m1'},{tipo:'image',texto:'',btn:'',media_id:'x'}); }
function dice(t){ __hist.push({role:'user',content:t}); onInbound_(C,{timestamp:'2',id:'m2'},{tipo:'text',texto:t,btn:''}); }`,ctx);
const R=s=>vm.runInContext(s,ctx);
R(`var __err=[]; logError_=function(w,c,a,d){ __err.push([c,a]); }; var __der=[]; derivar_=function(ctx,m){ __der.push(m); };`);
R(`nuevo(); iaActiva_=function(){return false;}; pasoIA_(C); pasoIA_(C);`);
eq(R('__der'),['IA apagada (límite de gasto general)','IA apagada (límite de gasto general)'],'deriva por el tope');
eq(R('JSON.stringify(__err.filter(function(e){return e[0]==="ia_apagada";}))'),JSON.stringify([['ia_apagada','IA apagada (límite de gasto general)']]),'queda ia_apagada una sola vez por hora');
R(`nuevo(); __err=[]; __der=[]; iaActiva_=function(){return true;}; iaLlamar_=function(){ return null; }; __hist.push({role:"user",content:"hola"}); pasoIA_(C);`);
eq(R('__err.filter(function(e){return e[0]==="ia_apagada";}).map(function(e){return e[1];})'),['la IA no respondió'],'la IA que no responde también');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
