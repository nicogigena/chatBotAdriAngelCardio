// 1.9.443, caso real (datos inventados): el paciente mandó la foto de la credencial, el bot le mostró el número ("Si es correcto, seguimos") y, sin
// esperar, mandó "¿En qué le puedo ayudar?". El paciente contestó "Es correcto" y el bot repitió la pregunta. Ahora la pregunta sale una sola vez,
// después de la confirmación. AFILIADO_ESPERA = no vuelve a lo de antes.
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
const P='¿En qué le puedo ayudar?';

// 1) el caso: después de mostrar el número NO sale la pregunta; sale una sola vez, cuando confirma
R('nuevo(); foto()');
eq(R('__s'),[R('TXT.afiliado_foto_ok'),'150000000001/00'],'después de la foto: el aviso y el número, y nada más (antes, además, "¿En qué le puedo ayudar?")');
eq(R('__ia'),0,'no se llama a la IA hasta que confirme');
eq(/respóndame "sí"/.test(R('TXT.afiliado_foto_ok')),true,'el aviso dice que conteste (antes "Si es correcto, seguimos" no dejaba claro si había que contestar)');
R("dice('Es correcto')");
eq(R('__s.filter(function(x){return x==="'+P+'";}).length'),1,'la pregunta sale UNA sola vez, después de la confirmación (antes 2)');
eq(R('__s.length'),3,'3 mensajes en total (antes 4)');
eq(/ya le mostró el número de afiliado/.test(R('__sis')),true,'la IA sabe que el número ya se mostró y no lo repite');
eq(R("datos_(C.c).identificacion.nro_afiliado"),'15000000000100','el número quedó cargado desde la foto');
// 2) la marca se limpia: un turno posterior ya no trae el aviso
R("dice('Quiero un turno')");
eq(/ya le mostró el número de afiliado/.test(R('__sis')),false,'el aviso a la IA vale para un solo turno');
// 3) AFILIADO_ESPERA = no: como antes, sigue sin esperar
props.AFILIADO_ESPERA='no';
R('nuevo(); foto()');
eq([R('__s.length'),R('__s[2]'),R('__ia')],[3,P,1],'con AFILIADO_ESPERA = no sigue de una, como antes');
delete props.AFILIADO_ESPERA;
// 4) si el nombre no coincide con el padrón, se pregunta como siempre (y también se espera)
R("validarAfiliado_=function(id){id.verif_afiliado='NOMBRE_DISTINTO';return 'ok';}; nuevo(); foto()");
eq([R('__s.length'),R('__s[2]')===R("txt_('verif_nombre')"),R('__ia')],[3,true,0],'nombre distinto: sale la pregunta de verificación y espera (sin cambios)');
console.log('afiliado_confirma: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
