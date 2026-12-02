const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const cat={}; parseCSV(fs.readFileSync(require('path').join(__dirname, '..', 'config', 'tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const [t,dest,tramo,campo,guia,opc,obl,act]=r;if(!t||!campo||campo[0]=='['||act=='no')return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__cat:cat,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='HORARIO_PABLO'?'9-13,16-18':null,setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'2026-11-19 10:00')}};
vm.createContext(ctx); vm.runInContext(code,ctx);
vm.runInContext(`
var __env=[], __resp=[];
catalogo_=function(){return __cat;}; reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaHistorial_=function(){return [{role:'user',content:'hola'}];}; iaLlamar_=function(){return __resp.shift();};
api_=function(p){ __env.push(p); return {ok:true,id:'w'}; }; logMsg_=function(){}; notify_=function(){}; guardarSolicitud_=function(){}; guardarPaciente_=function(){};
txt_=function(k){return k;}; excedeMensajes_=function(){return false;};
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};
`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};

R(`PropertiesService={getScriptProperties:function(){return {getProperty:function(k){return null;},setProperty:function(){}};}}; var __cc={}; CacheService={getScriptCache:function(){return {get:function(k){return __cc[k]||null;},put:function(k,v){__cc[k]=v;},remove:function(k){delete __cc[k];}};}};`);
const mod=(tr,txt,campo,extra)=>R(`__cc={}; ${campo?"__cc['opc_549']=JSON.stringify({campo:'"+campo+"'});":''} C.c.wa_id='549'; C.c.tramite='${tr}'; C.c.ia_turnos=3; C.c.datos=JSON.stringify(${JSON.stringify(extra||{})}); iaModeloTurno_(C.c,__cat,[{role:'user',content:${JSON.stringify(txt)}}]).id`);
eq(/haiku/.test(mod('primera_vez','Tomo y tengo recetas','medicacion')),true,'botón de medicación: Haiku');
eq(/haiku/.test(mod('primera_vez','Necesito recetas','medicacion')),true,'"Necesito recetas" como respuesta a medicación: Haiku');
eq(/sonnet/.test(mod('primera_vez','Necesito recetas','peso')),true,'pide recetas en otra pregunta: Sonnet');
eq(/sonnet/.test(mod('primera_vez','Necesito recetas','')),true,'pide recetas sin botones: Sonnet');
eq(/haiku/.test(mod('insumos','Necesito pañales y apósitos','')),true,'mismo trámite: Haiku');
// audio vacío: no deriva
R(`var __s2=[]; botText_=function(x,t){__s2.push(t);}; derivar_=function(x,m){__s2.push('DERIVA');}; transcribirAudio_=function(){return {ok:false,vacio:true};}; logMsg_=function(){}; logError_=function(){};
 C.c.estado='bot'; C.c.consentimiento='si'; PropertiesService={getScriptProperties:function(){return {getProperty:function(k){return k==='GEMINI_KEY'?'x':null;},setProperty:function(){}};}};`);
R(`onInbound_(C,{timestamp:'1',id:'a1'},{tipo:'audio',texto:'',media_id:'m1',btn:''}); onInbound_(C,{timestamp:'2',id:'a2'},{tipo:'audio',texto:'',media_id:'m2',btn:''}); onInbound_(C,{timestamp:'3',id:'a3'},{tipo:'audio',texto:'',media_id:'m3',btn:''})`);
eq(R('__s2.indexOf("DERIVA")'),-1,'tres audios vacíos: no deriva');
eq(R('__s2.filter(function(x){return x==="audio_no"}).length'),3,'pide repetir cada vez');
console.log(ok+' ok, '+fail+' fallas');
