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

R(`hubFichasIdx_=function(){return [{afil:'178417841784',nombre:'IRMA CASTRO',tels:['549']},{afil:'142293520926',nombre:'FUNES, ERNESTO RAUL',tels:['549']},{afil:'150000000001',nombre:'JUAN PEREZ',tels:['549']}];}; fichaFila_=function(){return {o:{par:'01'}};}; hoja_=function(){return {getLastRow:function(){return 1;},appendRow:function(){},getRange:function(){return {setValues:function(){return {setFontWeight:function(){}};}};}};}; ss_=function(){return {};};`);
const base=()=>R(`C.c.wa_id='549'; C.c.datos=JSON.stringify({identificacion:{quien_escribe:'familiar: Irma Castro, esposa',nombre_apellido:'Ernesto Raul Funes',nro_afiliado:'142293520926'}});`);
base(); R(`quienHoy_(C,{btn:'quien:178417841784'})`);
eq(R(`JSON.parse(C.c.datos).identificacion.quien_escribe`),'paciente','elige a quien escribía: paciente');
base(); R(`quienHoy_(C,{btn:'quien:150000000001'})`);
eq(R(`JSON.parse(C.c.datos).identificacion.quien_escribe`),'familiar: Irma Castro','otra persona: queda quien escribe sin vínculo');
R(`C.c.datos=JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Irma Castro',nro_afiliado:'178417841784'}}); quienHoy_(C,{btn:'quien:142293520926'})`);
eq(R(`JSON.parse(C.c.datos).identificacion.quien_escribe`),'familiar: Irma Castro','Irma pasa a escribir por el esposo');

R(`C.c.datos=JSON.stringify({identificacion:{quien_escribe:'familiar: Irma Castro, esposa',nombre_apellido:'Irma Castro',nro_afiliado:'178417841784'}}); quienHoy_(C,{btn:'quien:178417841784'})`);
eq(R(`JSON.parse(C.c.datos).identificacion.quien_escribe`),'paciente','misma persona con quién escribe mal: se corrige');
// 1.9.526, caso real del 18/12 (datos inventados): titular y pareja con el mismo número en el mismo teléfono. Los dos botones tenían el mismo id
// ("quien:<número>") y WhatsApp rechazó el mensaje con el error 131009; al tocar uno se tomaba siempre la primera ficha.
R(`hubFichasIdx_=function(){return [{row:5,afil:'150000000077',nombre:'ROSA GIL',tels:['549']},{row:9,afil:'150000000077',nombre:'PEDRO LOPEZ',tels:['549']}];}; __env.length=0;
 C.c.wa_id='549'; C.c.tramite=''; C.c.ia_turnos=0; C.c.sesion_ts=2; delete C.c._datos; C.c.datos=JSON.stringify({identificacion:{quien_escribe:'familiar: Rosa Gil, esposa',nombre_apellido:'Pedro Lopez',nro_afiliado:'150000000077'}}); quienHoy_(C,{texto:'Hola, necesito orden de interconsulta'})`);
const ids=R(`JSON.stringify(__env)`).match(/quien:[0-9:]+/g)||[];
eq(ids.length===2 && ids[0]!==ids[1],true,'titular y pareja: los botones tienen ids distintos ('+ids.join(', ')+')');
R(`quienHoy_(C,{btn:'quien:150000000077:5'})`);
eq(R(`[JSON.parse(C.c.datos).identificacion.nombre_apellido, JSON.parse(C.c.datos).identificacion.quien_escribe]`),['Rosa Gil','paciente'],'elige a la esposa (fila 5): pasa a ella, que es quien escribe');
R(`delete C.c._datos; C.c.datos=JSON.stringify({identificacion:{quien_escribe:'familiar: Rosa Gil, esposa',nombre_apellido:'Pedro Lopez',nro_afiliado:'150000000077'}}); quienHoy_(C,{btn:'quien:150000000077:9'})`);
eq(R(`JSON.parse(C.c.datos).identificacion.nombre_apellido`),'Pedro Lopez','elige al marido (fila 9): sigue él');
console.log(ok+' ok, '+fail+' fallas');
