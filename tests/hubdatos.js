const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const cat={}; parseCSV(fs.readFileSync(require('path').join(__dirname, '..', 'config', 'tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const [t,dest,tramo,campo,guia,opc,obl,act]=r;if(!t||!campo||campo[0]=='['||act=='no')return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__cat:cat,
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='ANTHROPIC_KEY'?'x':null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){}})}, Utilities:{formatDate:()=>'2026-11-19 13:00'}};
vm.createContext(ctx); vm.runInContext(code,ctx);
vm.runInContext(`
var __C={wa_id:'549',estado:'humano',tramite:'receta',datos:JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Elsa Quiroga',fecha_nacimiento:'18/05/1952'}}),pendientes:''};
var __sol=[], __pac=[];
assertOwner_=function(){}; catalogo_=function(){return __cat;}; chatRow_=function(){return {sh:{},row:2};};
readChat_=function(){return JSON.parse(JSON.stringify(__C));}; writeChat_=function(sh,row,c){ if(c._datos){c.datos=JSON.stringify(c._datos);} __C=JSON.parse(JSON.stringify(c)); delete __C._datos; };
guardarSolicitud_=function(c,t,e){__sol.push(t+':'+e);}; guardarPaciente_=function(c,id){__pac.push(id.nombre_apellido);}; bump_=function(){};
padron_=function(){return {};};
iaLlamar_=function(wa,mod,sys,tools,msgs){ __sys=sys[0].text; return {datos:{dni:'12345678', peso:'70', medicacion:'losartán 50 mg mañana'}, dudas:''}; };
`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,A,B);}};
eq(R(`hubFicha('549').tramite`),'receta','ficha trae trámite');
const ex=R(`hubExtraerDatos('549','primera_vez','DNI 12345678, pesa 70, toma losartán 50 a la mañana')`);
eq(ex.ok && ex.datos.peso,'70','IA propone');
eq(R(`__sys.indexOf('## primera_vez')>=0 && __sys.indexOf('## insumos')<0`),true,'catálogo acotado al trámite');
let g=R(`hubGuardarDatos('549','primera_vez',{dni:'12345678',peso:'70',medicacion:'losartán',inventado:'x',nombre_apellido:'Elsa Quiroga'},false)`);
eq(g.ok,true,'guarda');
eq(R(`JSON.parse(__C.datos).identificacion.dni`),'12345678','dni a mano');
eq(R(`JSON.parse(__C.datos).primera_vez.peso`),'70','peso');
eq(R(`JSON.parse(__C.datos).primera_vez.inventado===undefined`),true,'ignora campos que no existen');
eq(R(`[__C.tramite, __C.pendientes]`),['receta','["primera_vez"]'],'queda pendiente para el bot');
g=R(`hubGuardarDatos('549','primera_vez',{peso:''},false)`);
eq(R(`JSON.parse(__C.datos).primera_vez.peso===undefined`),true,'vacío borra');
g=R(`hubGuardarDatos('549','receta',{},true)`);
eq([g.ok, /faltan/.test(g.error)],[false,true],'no cierra sin obligatorios');
g=R(`hubGuardarDatos('549','receta',{nro_afiliado:'123'},false)`);
eq(g.ok,false,'afiliado inválido rechazado');
g=R(`hubGuardarDatos('549','receta',{nro_afiliado:'15204796042100', mail:'e@x.com', primera_consulta:'Si'},true)`);
eq([g.ok,g.cerrado],[true,true],'cierra receta');
eq(R(`__sol[__sol.length-1]`),'receta:cargada por el equipo','fila en S_receta');
eq(R(`[__C.tramite,__C.pendientes]`),['primera_vez',''],'pasa al pendiente');
g=R(`hubGuardarDatos('549','primera_vez',{nro_afiliado:'152621871122', par:'1'},false)`);
eq([g.ok, JSON.parse(R('__C.datos')).identificacion.par],[true,'01'],'par en su casilla');
g=R(`hubGuardarDatos('549','primera_vez',{par:'123'},false)`);
eq(g.ok,false,'par inválido');
console.log(ok+' ok, '+fail+' fallas');
// --- Revisar chat ---
vm.runInContext(`
ultimosMsgs_=function(){return [{dir:'in',autor:'paciente',texto:'Hola, soy Elsa'},{dir:'out',autor:'bot',texto:'¿Cuánto pesa?'},{dir:'in',autor:'paciente',texto:'🎤 peso 68, bueno en realidad 70'},{dir:'out',autor:'equipo',texto:'Gracias'}];};
iaLlamar_=function(wa,mod,sys,tools,msgs,rol){ __sys=sys[0].text; __msg=msgs[0].content; __rol=rol; return {datos:{peso:'70'},dudas:''}; };
`,ctx);
const rc=R(`hubRevisarChat('549','primera_vez')`);
eq([rc.ok, rc.datos.peso], [true,'70'], 'revisar chat propone');
eq(R(`__msg.indexOf('PACIENTE: 🎤 peso 68')>=0 && __msg.indexOf('PABLO: Gracias')>=0 && __msg.indexOf('ASISTENTE: ')>=0`), true, 'arma la charla con roles');
eq(R(`/Tomá solo lo que dijo o confirmó el PACIENTE/.test(__sys) && __rol==='revisar chat'`), true, 'instrucción de chat');
vm.runInContext(`ultimosMsgs_=function(){return [{dir:'out',autor:'bot',texto:'Hola'}];};`,ctx);
eq(R(`hubRevisarChat('549','primera_vez').ok`), false, 'sin mensajes del paciente');
console.log('revisar chat: '+ok+' ok, '+fail+' fallas (acumulado)');
