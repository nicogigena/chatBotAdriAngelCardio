const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({}),setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'2026-12-02 10:00')}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx); vm.runInContext("recetaDemoraTxt_=function(){return '';};",ctx); // 1.9.487: la demora se prueba en receta_demora.js
vm.runInContext(`sheet_=function(){return __h;}; prop_=function(){return '';}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
var __env=[], __resp=[], __cerro=[];
reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaLlamar_=function(){return __resp.shift();}; api_=function(p){ __env.push(p); return {ok:true,id:'w'}; }; logMsg_=function(){}; notify_=function(){};
guardarSolicitud_=function(){}; guardarPaciente_=function(){}; logError_=function(){}; txt_=function(k){return k;}; excedeMensajes_=function(){return false;};
var __cerrar=cerrarTramite_; mailSolicitud_=function(){}; encuestaProgramar_=function(){}; pruebaAviso_=function(){}; botButtons_=function(c,t,b){ __env.push({text:{body:t+' ['+b.map(function(x){return x.title;}).join('|')+']'}}); return true; };
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const turno=(resp,hist)=>{ R(`__env.length=0; __cerro.length=0; iaHistorial_=function(){return ${JSON.stringify(hist)};}; __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return R(`__env.map(function(p){return p.text?p.text.body:(p.interactive?p.interactive.body.text:'');}).join(' || ')`); };
// 1.9.469, examen de charlas (E21), datos inventados: turno de primera vez con la ficha a medias (modalidad y disponibilidad ya cargadas). A "¿Tiene alguna
// alergia?" contestó "No, ninguna. Y necesito las recetas del losartán 50 y del enalapril 10". La IA anotó medicacion = "Necesito recetas" sin los nombres
// (o no anotó nada): la receta quedaba en la cola sin remedios y, al arrancar, pedía las fotos. Ahora el código lee el mensaje.
R(`var __roles=[]; iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ __roles.push(rol); if(rol==='receta_lista') return {items:[{droga:'Losartán',mg:'50 mg'},{droga:'Enalapril',mg:'10 mg'}],excluidos:[]}; return __resp.shift()||{}; };`);
const dat=()=>{ const pv={}; R('__CAT').primera_vez.campos.some(f=>{ if(f.campo==='alergias') return true; pv[f.campo]=f.opciones?String(f.opciones).split('|')[0]:'No'; return false;}); Object.assign(pv,{modalidad:'Virtual',disponibilidad:'Lunes a viernes por la mañana',_demora_avisada:'si'}); return {identificacion:{nombre_apellido:'Paciente Inventada',nro_afiliado:'150000000001',quien_escribe:'paciente',atendido_dra:'no'},primera_vez:pv}; };
const PREG={role:'assistant',content:'¿Tiene alguna alergia a medicamentos o alimentos?'};
const caso=(resp,texto)=>{ R(`C.c.tramite='primera_vez'; C.c.pendientes=''; C.c.datos=${JSON.stringify(JSON.stringify(dat()))}; delete C.c._datos; __roles.length=0;`); turno(Object.assign({respuesta:'Anotado. ¿Toma alguna medicación?',listo:false},resp),[PREG,{role:'user',content:texto}]); return { items:R('JSON.stringify(((datos_(C.c)._receta_pedida||{}).items||[]).map(function(x){return x.droga+" "+x.mg;}))'), cola:R('C.c.pendientes'), lecturas:R('__roles.filter(function(r){return r==="receta_lista";}).length'), med:R('datos_(C.c).primera_vez.medicacion||""') }; };
const T='No, ninguna. Y necesito las recetas del losartán 50 y del enalapril 10';
const DOS='["Losartán 50 mg","Enalapril 10 mg"]';
// (1) la IA anota "Necesito recetas" sin los nombres: se guardan, la medicación de la ficha los nombra
let o=caso({tramite:'primera_vez',datos:{alergias:'No',medicacion:'Necesito recetas'}},T);
eq([o.items,o.cola,o.lecturas,o.med],[DOS,'["receta"]',1,'Losartán 50 mg, Enalapril 10 mg (necesita recetas)'],'medicación sin nombres: los toma del mensaje');
// (2) la IA abre la receta (el camino de la 1.9.436): igual que antes, una sola lectura
o=caso({tramite:'receta',datos:{alergias:'No'}},T);
eq([o.items,o.cola,o.lecturas],[DOS,'["receta"]',1],'la IA abrió la receta: una sola lectura');
// (3) la IA no hace nada con el pedido: lo encola el código, con los remedios
o=caso({tramite:'primera_vez',datos:{alergias:'No'}},T);
eq([o.items,o.cola,o.lecturas],[DOS,'["receta"]',1],'la IA no lo anotó: lo encola el código');
// (4) "no necesito recetas": no es un pedido (tampoco en la medicación)
o=caso({tramite:'primera_vez',datos:{alergias:'No',medicacion:'Enalapril 10, no necesita recetas'}},'No, ninguna. Tomo enalapril 10 pero no necesito recetas, ya las tengo');
eq([o.items,o.cola,o.lecturas],['[]','',0],'negación: nada');
// (5) camino de siempre (1.9.450): la medicación ya trae el nombre, se lee de ahí
o=caso({tramite:'primera_vez',datos:{alergias:'No',medicacion:'Enalapril 10 mg (necesita recetas)'}},'Tomo enalapril 10, necesito recetas');
eq([o.cola,o.med],['["receta"]','Enalapril 10 mg (necesita recetas)'],'la medicación con el nombre: no se toca');
// (6) al arrancar la receta, "Anoté:" con los dos, sin pedir las fotos como si no hubiera nombrado ninguno
o=caso({tramite:'primera_vez',datos:{alergias:'No',medicacion:'Necesito recetas'}},T);
R(`C.c.tramite='receta'; C.c._sigueAuto=true; __env.length=0; recetaChatInicio_(C,'','');`);
const ini=R(`__env.map(function(p){return p.text?p.text.body:'';}).join(' || ')`);
eq(/^Anoté: Losartán 50 mg, Enalapril 10 mg\./.test(ini),true,'arranca con "Anoté:" y los dos remedios');
console.log('receta_media_ficha_texto: '+ok+' ok, '+fail+' falla(s)');
