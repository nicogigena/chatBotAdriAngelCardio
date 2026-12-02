// Solicitudes sin filas repetidas y mail completo para Pablo (1.9.290)
const fs=require('fs'),vm=require('vm');
const store={}, props={};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})}, LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true;},releaseLock(){}})},
 Utilities:{formatDate:(d,tz,f)=>{const x=new Date(d.getTime()-3*3600000);const p=n=>String(n).padStart(2,'0');return f==='yyyy-MM-dd HH:mm'?x.getUTCFullYear()+'-'+p(x.getUTCMonth()+1)+'-'+p(x.getUTCDate())+' '+p(x.getUTCHours())+':'+p(x.getUTCMinutes()):'30/11/2026';}}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
const R=c=>vm.runInContext(c,ctx);
R(`var __rows=[]; var __sh={ getLastRow:function(){return __rows.length;}, getLastColumn:function(){return __rows[0]?__rows[0].length:0;},
  getRange:function(r,c,nr,nc){ return { getValue:function(){ var row=__rows[r-1]||[]; return row[c-1]===undefined?'':row[c-1]; }, getValues:function(){ var o=[]; for(var i=0;i<(nr||1);i++){ var row=__rows[r-1+i]||[]; var x=[]; for(var j=0;j<(nc||1);j++) x.push(row[c-1+j]===undefined?'':row[c-1+j]); o.push(x);} return o; },
    setValues:function(v){ for(var i=0;i<v.length;i++){ __rows[r-1+i]=__rows[r-1+i]||[]; for(var j=0;j<v[i].length;j++) __rows[r-1+i][c-1+j]=v[i][j]; } return this; }, setFontWeight:function(){return this;} }; },
  appendRow:function(f){ __rows.push(f.slice()); } };
 hoja_=function(){return __sh;}; ss_=function(){return {};}; pintarVerif_=function(){}; logError_=function(){};
 catalogo_=function(){return {identificacion:{campos:[]},primera_vez:{destino:'Pablo',campos:[{campo:'modalidad'},{campo:'disponibilidad'}]}};};
 function chat(v){ return {wa_id:'549115',datos:JSON.stringify({identificacion:{nombre_apellido:'Silvia T'},primera_vez:v})}; }`);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
let r1=R("JSON.stringify(guardarSolicitud_(chat({modalidad:'Presencial'}),'primera_vez','nueva',''))");
let r2=R("var C2=chat({modalidad:'Presencial',disponibilidad:'tardes'}); JSON.stringify([guardarSolicitud_(C2,'primera_vez','nueva',''), C2._solActualiza])");
eq([JSON.parse(r1).actualizada, JSON.parse(r2)[0].actualizada, JSON.parse(r2)[1], R('__rows.length')],[false,true,true,2],'se cierra dos veces: una sola fila (encabezado + 1)');
const H=R('__rows[0]'), F=R('__rows[1]');
eq([F[H.indexOf('modalidad')],F[H.indexOf('disponibilidad')],F[H.indexOf('estado')]],['Presencial','tardes','nueva'],'la fila tiene lo nuevo y lo viejo');
R("guardarSolicitud_(chat({}),'primera_vez','derivada','se frustró')");
eq([R('__rows.length'),R("__rows[1][__rows[0].indexOf('estado')]"),R("__rows[1][__rows[0].indexOf('motivo')]"),R("__rows[1][__rows[0].indexOf('modalidad')]")],[2,'derivada','se frustró','Presencial'],'derivada: actualiza estado y motivo, no borra datos');
R("__rows[1][__rows[0].indexOf('fecha')]='2026-11-30 10:00';"); R("guardarSolicitud_(chat({modalidad:'Virtual'}),'primera_vez','nueva','')");
eq(R('__rows.length'),3,'más de 3 horas después: fila nueva');
R("guardarSolicitud_({wa_id:'549999',datos:JSON.stringify({identificacion:{},primera_vez:{modalidad:'Virtual'}})},'primera_vez','nueva','')");
eq(R('__rows.length'),4,'otro paciente: fila nueva');
// mail completo a Pablo con actualización
R(`__mails=[]; mail_=function(o){__mails.push(o);}; mailLog_=function(){}; copiaTodo_=function(){}; telChat_=function(){return '+549';}; mailDestino_=function(x){return x+'@x';}; resumenSolicitud_=function(){return 'Primera vez presencial, tardes';};
 var C3=chat({modalidad:'Presencial',disponibilidad:'tardes'}); C3._solActualiza=true; mailSolicitud_({c:C3},'primera_vez','Pablo');`);
eq([R("__mails[0].to"), /^Primera vez - .*\(actualización\)$|actualización/.test(R("__mails[0].subject")), /modalidad: Presencial/i.test(R("__mails[0].body")), /Primera vez presencial/.test(R("__mails[0].body"))],['Pablo@x',true,true,true],'Pablo recibe el mail completo, marcado como actualización');
console.log(ok+' ok, '+f+' fallas');
// 1.9.295: número de pedido en la hoja y en el asunto
R("__rows.length=0;"); R("var C9=chat({modalidad:'Presencial'}); guardarSolicitud_(C9,'primera_vez','nueva','');");
eq([R("__rows[1][__rows[0].indexOf('id')]"), R("C9._solId")],['PV-1','PV-1'],'primer pedido PV-1');
R("var C10=chat({modalidad:'Virtual'}); C10.wa_id='549777'; guardarSolicitud_(C10,'primera_vez','nueva','');"); eq(R("C10._solId"),'PV-2','otro paciente PV-2');
R("var C11=chat({disponibilidad:'mañanas'}); guardarSolicitud_(C11,'primera_vez','nueva','');"); eq([R("C11._solId"),R('__rows.length')],['PV-1',3],'la actualización mantiene el número');
R("__mails=[]; C11._solActualiza=true; mailSolicitud_({c:C11},'primera_vez','Pablo');");
eq([/#PV-1( \(.*\))?$/.test(R("__mails[0].subject")), /pedido #PV-1/.test(R("__mails[0].body"))],[true,true],'el número va en el asunto y en el mail');
R("__mails=[]; var __m2=[]; mail_=function(o,s){ __m2.push(typeof o==='object'?o.subject:s); }; notify_({c:chat({})},'Te derivan un chat (Pablo)','Pablo','x');");
eq(R("__m2[0]"),'Te derivan un chat (Pablo) - Silvia T','derivación con el nombre en el asunto');
console.log(ok+' ok, '+f+' fallas (número de pedido)');
// 1.9.297: primera vez = turno (como control); eliminar solicitud
R(`catalogo_=function(){return {identificacion:{campos:[]},primera_vez:{destino:'Pablo',campos:[{campo:'sexo',tramo:'1 Datos personales',obl:true},{campo:'alergias',tramo:'3 Antecedentes',obl:true},{campo:'modalidad',tramo:'12 Turno',obl:true},{campo:'disponibilidad',tramo:'12 Turno',obl:true}]}};};
 __mails=[]; mail_=function(o){__mails.push(o);};
 var CP={wa_id:'549115',datos:JSON.stringify({identificacion:{nombre_apellido:'Ana M',ficha_clinica:'si (bot 30/11/2026)'},primera_vez:{sexo:'Femenino',alergias:'No',modalidad:'Presencial',disponibilidad:'tardes'}})}; mailSolicitud_({c:CP},'primera_vez','Pablo');`);
const sb=R("__mails[0].subject"), bb=R("__mails[0].body");
eq([/turno de primera vez/i.test(sb), /ficha primera vez/i.test(sb), /modalidad: Presencial/i.test(bb), /alergias/i.test(bb), /ficha clínica: completa/.test(bb)],[true,false,true,false,true],'primera vez: el pedido es el turno, la ficha solo como "completa" (desde la 1.9.351 la modalidad va en "Para dar el turno", y el sexo también: Pablo lo carga; lo clínico no)');
R("__rows=[['fecha','id','estado','wa_id'],['2026-12-01 01:00','PV-1','nueva','549115'],['2026-12-01 01:05','PV-2','nueva','549000']]; ss_=function(){return {getSheetByName:function(){return __sh;}};}; __sh.deleteRow=function(r){__rows.splice(r-1,1);}; assertOwner_=function(){};");
eq(R("hubEliminarSolicitud('549115','S_primera_vez',3).ok"),false,'no borra la de otro chat');
eq([R("hubEliminarSolicitud('549115','S_primera_vez',2).ok"),R('__rows.length'),R('__rows[1][1]')],[true,2,'PV-2'],'borra la de este chat');
console.log(ok+' ok, '+f+' fallas (primera vez y eliminar)');
