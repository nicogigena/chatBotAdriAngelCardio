const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const cat={}; parseCSV(fs.readFileSync(require('path').join(__dirname, '..', 'config', 'tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const [t,dest,tramo,campo,guia,opc,obl,act]=r;if(!t||!campo||campo[0]=='['||act=='no')return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__cat:cat,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='HORARIO_PABLO'?'9-13,16-18':null,setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:k=>(global.__m||(global.__m={}))[k]||null,put(k,v){(global.__m||(global.__m={}))[k]=v},remove(){}})},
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
const turno=(resp)=>{ R(`__env.length=0; __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return R(`__env[__env.length-1]`); };

let e=turno({respuesta:'¿Prefiere sexo?',listo:false,derivar:false,pregunta_campo:'sexo'});
R(`onInbound_(C,{timestamp:'1',id:'m1'},{tipo:'text',texto:'la segunda',btn:'',media_id:''})`);
eq(R(`JSON.parse(C.c.datos).primera_vez.sexo`),'Masculino','"la segunda" = 2.º botón');
R(`C.c.datos='{}'`);
e=turno({respuesta:'¿Tiene vacuna?',listo:false,derivar:false,pregunta_campo:'vac_antigripal'});
R(`onInbound_(C,{timestamp:'1',id:'m2'},{tipo:'text',texto:'Primera.',btn:'',media_id:''})`);
eq(R(`JSON.parse(C.c.datos).primera_vez.vac_antigripal`),'Si','"Primera." = 1.º botón');
// si el bot mandó otra cosa después, ya no vale
R(`C.c.datos='{}'; C.c.ultimo_ts = C.c.ultimo_ts + 5`);
R(`onInbound_(C,{timestamp:'1',id:'m3'},{tipo:'text',texto:'la primera',btn:'',media_id:''})`);
eq(R(`JSON.parse(C.c.datos).primera_vez`),undefined,'otro mensaje del bot en el medio: no se interpreta');
console.log(ok+' ok, '+fail+' fallas');
