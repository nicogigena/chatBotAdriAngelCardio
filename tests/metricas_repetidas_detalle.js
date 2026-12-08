// 1.9.430: debajo de la tabla de preguntas repetidas va el detalle, una fila por caso: hora, paciente, teléfono, dato, remedio y si se frenó o le llegó.
// Antes el teléfono se guardaba para contar pacientes y se imprimía solo la cantidad: para ver un caso había que buscarlo en la hoja Errores.
// El nombre sale de los datos del chat (identificacion.nombre_apellido), buscado por teléfono en la hoja Chats. Datos inventados.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else { fail++; console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b)); } };
const props={};
const p2=n=>String(n).padStart(2,'0');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,getProperties:()=>props})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='dd/MM HH:mm'?p2(d.getUTCDate())+'/'+p2(d.getUTCMonth()+1)+' '+p2(d.getUTCHours())+':'+p2(d.getUTCMinutes()):'2026-12-04'}};
vm.createContext(ctx);
['Code.gs','Metricas.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
const R=s=>vm.runInContext(s,ctx);
R(`iaLlamar_=function(){ return {causa:'x'}; };`);
const T=(h,m)=>new Date(Date.UTC(2026,11,4,h,m));
ctx.__err=[
 [T(9,5),'5491100000001','pregunta_anotado','motivo = dolor de oído','¿Para qué necesita ver al otorrino?'],
 [T(9,5),'5491100000001','pregunta_anotado_frenada','motivo','¿Quién le indicó la derivación?'],
 [T(10,30),'5491100000002','pregunta_anotado','motivo = control','¿Para qué es la derivación?'],
 [T(10,30),'5491100000002','pregunta_anotado_salio','motivo','no se pudo rehacer'],
 [T(11,0),'5491100000002','pregunta_anotado','medico = Dr. Inventado','¿Quién se la indicó?'],
 [T(11,15),'5491100000003','pide_dato_cargado','dni','¿Me indica su DNI?'],
 [T(12,40),'5491100000003','receta_repregunta','Losartán: por_dia','se vuelve a preguntar (vez 2): foto nueva'],
 [T(12,41),'5491100000004','receta_no_dijo','Enalapril: indico','contestó otros datos'],
 [T(12,50),'5491100000004','bloque_global','x','y'],
];
// La hoja Chats: wa_id en la primera columna y los datos en JSON
const iD=R('H_CHAT.indexOf("datos")');
const fila=(wa,nom)=>{ const r=new Array(iD+1).fill(''); r[0]=wa; r[iD]=nom===null?'{roto':JSON.stringify(nom?{identificacion:{nombre_apellido:nom}}:{}); return r; };
const chats=[fila('5491100000001','Ana Prueba'),fila('5491100000002','Beto Ejemplo'),fila('5491100000003',''),fila('5491100000004',null),fila('5491100000009','Otra Persona')];
let leidas=0;
ctx.__ss={getSheetByName:n=>n==='Chats'?{getLastRow:()=>chats.length+1,getRange:(f,c,nf,nc)=>({getValues:()=>{leidas++;return chats.slice(f-2,f-2+nf).map(r=>r.slice(c-1,c-1+nc));}})}:null};
const nom=JSON.parse(R('JSON.stringify(metNombresChats_(__ss, __err.map(function(r){return r[1];})))'));
eq(nom,{'5491100000001':'Ana Prueba','5491100000002':'Beto Ejemplo'},'nombres por teléfono; sin nombre o con los datos rotos, nada');
eq(leidas,1,'la hoja Chats se lee una sola vez');
eq(JSON.parse(R('JSON.stringify(metNombresChats_({getSheetByName:function(){throw new Error("colgada");}}, ["5491100000001"]))')),{},'si la hoja no responde, sin nombres (no rompe el informe)');

ctx.__nom=nom;
const t=JSON.parse(R('JSON.stringify(metRepetidas_(__err, false, __nom))'));
const iDet=t.findIndex(r=>r[0]==='DETALLE DE PREGUNTAS REPETIDAS');
eq(t[iDet].slice(1),['hora','paciente','teléfono','dato','remedio','se frenó o le llegó'],'el encabezado del detalle');
eq(iDet>t.findIndex(r=>/^PREGUNTAS REPETIDAS/.test(r[0])),true,'va debajo de la tabla');
const det=t.slice(iDet+1);
eq(det,[
 ['',"'04/12 09:05",'Ana Prueba',"'+5491100000001",'motivo','','se frenó'],
 ['',"'04/12 10:30",'Beto Ejemplo',"'+5491100000002",'motivo','','le llegó'],
 ['',"'04/12 11:00",'Beto Ejemplo',"'+5491100000002",'medico','','sin dato'],
 ['',"'04/12 11:15",'',"'+5491100000003",'ya cargado: dni','','sin dato'],
 ['',"'04/12 12:40",'',"'+5491100000003",'cuántas toma por día','Losartán','le llegó'],
 ['',"'04/12 12:41",'',"'+5491100000004",'quién lo indicó','Enalapril','se frenó (quedó "no sabe")'],
],'una fila por pregunta repetida: la frenada o la salida va en la fila de su pregunta, no en otra');
eq(R('metRepetidas_(__err, false, __nom).nTabla'),7,'nTabla: el título, las 5 filas de datos y el total (para dar formato a las cantidades)');
// sin nombres (llamadas viejas) no rompe; sin registros, nada
eq(JSON.parse(R('JSON.stringify(metRepetidas_(__err, false))')).slice(iDet+1).map(r=>r[2]),['','','','','',''],'sin el mapa de nombres: detalle sin nombres');
eq(R('metRepetidas_([[new Date(),"5491100000004","bloque_global","x","y"]], false).length'),0,'sin preguntas repetidas no hay tabla ni detalle');
// la tabla de arriba no cambió
eq(t.find(r=>r[0]==='ficha / trámite: motivo').slice(1,5),[2,1,1,2],'la tabla de cantidades sigue igual');
console.log('metricas_repetidas_detalle: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
