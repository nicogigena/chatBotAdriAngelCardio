// 1.9.368, caso real (anonimizado): se cerró una orden de estudios indicada por otro médico sin pedir la orden. El paciente preguntó "¿Te paso la orden?",
// el bot le dijo que no hacía falta, y al otro día Natalia se la tuvo que pedir con el aviso de 24 h (dos mensajes cobrados).
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},Utilities:{formatDate:()=>'2026-12-02 12:00:00'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=x=>vm.runInContext(x,ctx);
R(`sheet_=function(){return __h;}; prop_=function(){return '';}; var CAT=catalogo_(); catalogo_=function(){return CAT;};`);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
const id={quien_escribe:'paciente',nombre_apellido:'Ana Prueba',nro_afiliado:'150000000000',par:'00'};
const falta=v=>R(`faltantes_(CAT,${JSON.stringify({identificacion:id,estudios:v})},'estudios').map(function(x){return x.f.campo;})`);
eq(falta({tipo_estudio:'Otro estudio',estudio_detalle:'ecografía',indicado_por:'Dr. Gómez, traumatólogo'}),['foto_indicacion'],'otro médico: la orden se pide antes de cerrar');
eq(falta({tipo_estudio:'Otro estudio',estudio_detalle:'ecografía',indicado_por:'Dr. Gómez',foto_indicacion:'No tiene'}),[],'si no la tiene, se cierra igual');
eq(falta({tipo_estudio:'Otro estudio',estudio_detalle:'ecografía'}),[],'si no dice quién se lo indicó, no se pregunta (ningún mensaje de más)');
eq(falta({tipo_estudio:'Otro estudio',estudio_detalle:'ecografía',indicado_por:'Dra. Angel'}),[],'la indicó la Dra.: no se pide');
eq(falta({tipo_estudio:'Otro estudio',estudio_detalle:'ecografía',indicado_por:'nadie, lo pido yo'}),[],'por su cuenta: no se pide');
// llega la foto después del cierre: aviso a Natalia y un solo mensaje, sin la IA
R(`var __mails=[], __bot=[], __ia=0; notify_=function(ctx,a,d){__mails.push(a+' -> '+d);}; botText_=function(ctx,t){__bot.push(t);return true;}; logMsg_=function(){}; actualizarTextoMsg_=function(){}; guardarAdjunto_=function(){};
 txt_=function(k){return k;}; excedeMensajes_=function(){return false;}; iaActiva_=function(){return true;}; pasoIA_=function(){__ia++;}; quienHoy_=function(){return false;}; logError_=function(){}; esperaMs_=function(){return 0;};
 var C={c:{wa_id:'5491100000004',estado:'bot',consentimiento:'2026-12-02',tramite:'',nota:'cerrado:estudios',ultima_notif_ts:Date.now()-60000,datos:'{}',ultimo_ts:Date.now()-60000,sesion_ts:1}};
 onInbound_(C,{id:'w1',type:'image',image:{id:'M1'},timestamp:String(Math.floor(Date.now()/1000))},{tipo:'image',media_id:'M1',texto:'',btn:''});`);
eq([R('__mails'),R('__bot'),R('__ia')],[['Llegó la orden (estudios complementarios) -> Natalia'],['orden_recibida'],0],'foto después del cierre: aviso a Natalia y "ya se la pasé"');
R(`__mails.length=0; __bot.length=0; C.c.nota=''; onInbound_(C,{id:'w2',type:'image',image:{id:'M2'},timestamp:String(Math.floor(Date.now()/1000))},{tipo:'image',media_id:'M2',texto:'',btn:''});`);
eq([R('__mails'),R('__ia')],[[],1],'camino de siempre: sin una orden recién cerrada, la foto la ve la IA');
// la IA sabe que tiene que decir que sí
R(`C.c.nota='cerrado:estudios'; reglas_=function(){return '';}; instruccionActiva_=function(){return null;}; pabloEnHorario_=function(){return true;};`);
let cx=''; try { cx=R('contexto_(C.c,CAT)'); } catch(e){ cx=String(e); }
eq(/Si ofrece mandar la orden.*decile que sí/.test(cx),true,'contexto: si ofrece mandar la orden, que sí');
console.log(ok+' ok, '+f+' fallas');
