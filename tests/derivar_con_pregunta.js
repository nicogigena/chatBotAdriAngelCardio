// 1.9.477: la IA marca derivar pero su mensaje pregunta algo. Caso real (14/12, anonimizado): "No, espero hablar con la doctora" en la ficha del turno,
// derivó con "Le aviso a la Dra. ... Mientras tanto, ¿toma alguna otra medicación?" y el chat quedó en humano: la paciente contestó tres veces sin respuesta.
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
vm.runInContext(`var __not=[], __log=[]; notify_=function(x,a,d,e){ __not.push(d+': '+a); }; logError_=function(w,k,a,b){ __log.push(k); };
var __der=derivar_; var __derivo=0; derivar_=function(){ __derivo++; return __der.apply(this, arguments); };`, ctx);
let ok=0, mal=0; const it=(n,c)=>{ if(c){ok++;console.log('ok   '+n);} else {mal++;console.log('MAL  '+n);} };
function turno(resp, c0){
  vm.runInContext(`__env.length=0; __not.length=0; __log.length=0; __derivo=0; __resp.length=0;`, ctx);
  ctx.__r=resp; ctx.__c0=c0||{};
  vm.runInContext(`__resp.push(__r); var CC={c:Object.assign({wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1},__c0)};
   iaHistorial_=function(){ return [{role:'user',content:'No, espero hablar con la doctora'}]; };
   try { pasoIA_(CC); } catch(e){ __log.push('EXC '+e); }`, ctx);
  return vm.runInContext('({est:CC.c.estado, env:__env.map(function(p){return JSON.stringify(p);}).join(" "), not:__not.slice(), log:__log.slice(), der:__derivo})', ctx);
}
// Caso real: deriva con una pregunta: el bot sigue, el aviso va por mail
let o=turno({respuesta:'Entiendo. Le aviso a la Dra. Angel que quiere hablar con ella. Mientras tanto, ¿toma alguna otra medicación además del clonazepam?',derivar:true,motivo:'quiere hablar con la doctora',datos:{}});
it('no pasa a humano', o.est==='bot' && !o.log.some(function(x){return /^EXC/.test(x);}));
it('no llama a derivar_', o.der===0);
it('manda la pregunta', /otra medicaci/.test(o.env));
it('avisa al equipo por mail', o.not.length===1 && /Pide hablar/.test(o.not[0]));
it('registro derivar_con_pregunta', o.log.indexOf('derivar_con_pregunta')>=0);
// Camino feliz: deriva sin preguntar: pasa a humano como antes
o=turno({respuesta:'Le aviso a Pablo, que le escribe por acá en horario de atención.',derivar:true,motivo:'pidió hablar con Pablo',datos:{}});
it('sin pregunta: pasa a humano', o.est==='humano' && o.der===1);
it('sin pregunta: sin registro nuevo', o.log.indexOf('derivar_con_pregunta')<0);
// Soporte (falla técnica) no entra aunque pregunte
o=turno({respuesta:'¿Me lo repite?',derivar:true,derivar_a:'Soporte',motivo:'x',datos:{}});
it('Soporte deriva igual', o.est==='humano');
// La descripción de la herramienta lo dice
it('descripción de derivar', /espero hablar con la doctora/.test(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8')));
console.log(ok+' ok, '+mal+' mal'); if(mal) process.exitCode=1;
