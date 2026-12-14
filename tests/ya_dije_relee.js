const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({}),setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'2026-12-02 10:00')}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`sheet_=function(){return __h;}; prop_=function(){return '';}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
var __env=[], __resp=[], __cerro=[];
reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaLlamar_=function(){return __resp.shift();}; api_=function(p){ __env.push(p); return {ok:true,id:'w'}; }; logMsg_=function(){}; notify_=function(){};
guardarSolicitud_=function(){}; guardarPaciente_=function(){}; logError_=function(){}; txt_=function(k){return k;}; excedeMensajes_=function(){return false;};
var __cerrar=cerrarTramite_; mailSolicitud_=function(){}; encuestaProgramar_=function(){}; pruebaAviso_=function(){}; botButtons_=function(c,t,b){ __env.push({text:{body:t+' ['+b.map(function(x){return x.title;}).join('|')+']'}}); return true; };
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
R(`txt_=function(k){ return TXT[k]||k; }; var __der=[]; derivar_=function(ctx,m,t){ __der.push(m); }; etiquetaBot_=function(){}; var __dicho='';
recuperarDicho_=function(){ return __dicho; }; var __logs=[]; logError_=function(w,k){ __logs.push(k); };`);
// 1.9.473 (Nico): "ya le dije" solo, la primera vez en el pedido, relee la charla en vez de derivar; el preámbulo dice lo que pasó y va en el mismo mensaje.
const P=(t,c)=>R(`(function(){ var c=${JSON.stringify(c)}; var r=[]; ${JSON.stringify(t)}.split('##').forEach(function(x,i){ if(i&&c._yaDijeTurno) delete c._yaDijeTurno; r.push(confusaPedido_(c,x)); }); return r; })()`);
const CC={wa_id:'549',tramite:'control',sesion_ts:7,datos:'{}'};
eq(P('Ya le dije##Ya le dije',CC),[false,true],'ya le dije: la primera relee, la segunda deriva');
eq(P('ya le dije, ¿cuántas veces le tengo que decir?',CC),[true],'con otra señal: deriva');
eq(P('¿Estoy hablando con una máquina? Ya le dije',CC),[true],'con la máquina: deriva');
eq(P('No me está entendiendo',CC),[true],'otra confusión: deriva como antes');
eq(P('Ya le dije',Object.assign({},CC,{datos:JSON.stringify({_yaDije:'7:receta'})})),[false],'en otro pedido vuelve a contar desde cero');
eq(R(`(function(){ var c=${JSON.stringify(CC)}; return [confusaPedido_(c,'Ya le dije'), confusaPedido_(c,'Ya le dije')]; })()`),[false,false],'en el mismo turno (pasoIA_ y la receta) no deriva');
// el turno entero
const turno=(resp,hist)=>{ R(`__env.length=0; __der.length=0; __resp.length=0; delete C.c._yaDijeTurno; iaHistorial_=function(){return ${JSON.stringify(hist)};}; __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return R(`__env.map(function(p){return p.text?p.text.body:(p.interactive?p.interactive.body.text:'');}).join(' || ')`); };
const ID={identificacion:{nombre_apellido:'Mujer Inventada Prueba',nro_afiliado:'333444555601',quien_escribe:'paciente',fecha_nacimiento:'01/01/1950',sexo:'Femenino'}};
const ini=()=>R(`C.c.tramite='control'; C.c.nota=''; C.c.pendientes=''; C.c.estado='bot'; C.c.sesion_ts=7; delete C.c._datos; C.c.datos=${JSON.stringify(JSON.stringify(ID))};`);
ini(); const f0=R(`faltantes_(catalogo_(),datos_(C.c),'control')[0].f.campo`);
R(`__dicho='Lunes a la mañana';`);
const h=[{role:'user',content:'Quiero un turno de control'},{role:'assistant',content:'¿Qué necesita?'},{role:'user',content:'Ya le dije'}];
const m1=turno({respuesta:'Tiene razón, disculpe. || ¿Prefiere virtual o presencial?',tramite:'control',datos:{},listo:false},h);
eq([__der=R('__der.length'), m1],[0,'Tiene razón, releí la charla: me había dicho Lunes a la mañana.\n\n¿Prefiere virtual o presencial?'],'encontrado: un solo mensaje con el preámbulo (campo '+f0+')');
eq(R(`JSON.parse(C.c.datos)._yaDije`),'7:control','queda marcado');
// la segunda vez en el mismo pedido deriva
turno({respuesta:'x',tramite:'control',datos:{},listo:false},h);
eq(R('__der.length'),1,'segunda vez: deriva');
// no encontrado
ini(); R(`__dicho='';`);
const m3=turno({respuesta:'Disculpe, no me quedó registrado. ¿Qué días puede?',tramite:'control',datos:{},listo:false},h);
eq([R('__der.length'), m3],[0,'Releí la charla y no lo encuentro, disculpe.\n\n¿Qué días puede?'],'no encontrado: preámbulo y la misma pregunta');
// camino feliz: sin "ya le dije" no hay preámbulo
ini();
const m4=turno({respuesta:'Tiene razón, es virtual. ¿Qué días puede?',tramite:'control',datos:{},listo:false},[{role:'user',content:'Quiero un turno'}]);
eq(m4,'Tiene razón, es virtual. ¿Qué días puede?','sin "ya le dije" la respuesta queda igual');
console.log('ya_dije_relee: '+ok+' ok, '+fail+' falla(s)');
