const fs=require('fs'),vm=require('vm');
const props={MAIL_NATALIA:'nat@x.com',MAIL_ADRIANA:'dra@x.com',NOTIFY_EMAIL:'nico@x.com',HUB_URL:'https://hub'};
const sent=[];
const ctx={console,JSON,Date,Math,Number,String,Object,Array,RegExp,isNaN,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:()=>'2026-11-29 18:40',newBlob:(b,m,n)=>({n})},Session:{getEffectiveUser:()=>({getEmail:()=>'lubri@x.com'}),getActiveUser:()=>({getEmail:()=>'lubri@x.com'})},MailApp:{sendEmail:o=>sent.push(JSON.parse(JSON.stringify(o)))}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
let ok=0,fail=0;const eq=(a,b,n)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{fail++;console.log('FALLA',n,JSON.stringify(a),'!=',JSON.stringify(b));}};
const hojas={};
function hoja(n,rows){ hojas[n]={rows, getName:()=>n, getLastRow:()=>rows.length, getLastColumn:()=>rows[0].length, getDataRange:()=>({getValues:()=>rows}), appendRow:r=>rows.push(r),
  getRange:(r,c,nr,nc)=>({getValues:()=>rows.slice(r-1,r-1+(nr||1)).map(x=>x.slice(c-1,c-1+(nc||1)).concat(Array(Math.max(0,(nc||1)-x.slice(c-1).length)).fill(''))),setValues(){return this;},setFontWeight(){return this;},setNumberFormat(){return this;}}),
  getMaxRows:()=>100,getMaxColumns:()=>20,setFrozenRows(){} }; return hojas[n]; }
const H=['fecha','estado','wa_id','quien_escribe','nombre_apellido','fecha_nacimiento','nro_afiliado','par','dni','cuit','en_padron','mail','motivo','verif_afiliado','especialidad'];
hoja('S_derivacion_especialista',[H,['2026-11-28 13:14','test','5491166321616','paciente','Hugo Prueba Ruiz','','150399999999','00','','','','','','','Dermatología'],['2026-11-29 10:00','nueva','5491166321616','paciente','Hugo Prueba Ruiz','','150399999999','00','','','','','','','Cardiología']]);
hoja('S_receta',[H.slice(0,14).concat(['lista']),['2026-11-29 11:00','nueva','5491166321616','paciente','Hugo Prueba Ruiz','','','','','','','','','','Losartán 50'],['2026-11-29 11:00','nueva','5490000000000','paciente','Otro','','','','','','','','','','x']]);
hoja('MailsSolicitudes',[['ts','fecha','wa_id','tramite','para','asunto','mail','ref'],[1,'2026-11-29 11:01','5491166321616','receta','nat@x.com','Consultorio: receta - Hugo',JSON.stringify({to:'nat@x.com',subject:'Consultorio: receta - Hugo',body:'cuerpo',htmlBody:'<p>h</p>',_adj:[{m:'m1',n:'caja'},{m:'m2',n:'ind'}]}),'']]);
hoja('ColaMails',[['ts','mail'],[1,JSON.stringify({subject:'Consultorio: receta - Hugo'})]]);
vm.runInContext(`assertOwner_=function(){}; catalogo_=function(){return {derivacion_especialista:{destino:'Natalia',campos:[]},receta:{destino:'Natalia',campos:[]}};};
 bajarMedia_=function(m){ return m==='m1'?{ok:true,bytes:[1,2],mime:'image/jpeg'}:{ok:false}; };`,ctx);
ctx.__hojas=hojas; vm.runInContext(`ss_=function(){return {getSheetByName:function(n){return __hojas[n]||null;},getSheets:function(){return Object.keys(__hojas).map(function(k){return __hojas[k];});},insertSheet:function(){return null;}};};`,ctx);
let r=vm.runInContext("hubSolicitudes('5491166321616')",ctx);
eq(r.items.map(x=>x.tramite+'|'+x.fecha),['receta|2026-11-29 11:00','derivacion_especialista|2026-11-29 10:00','derivacion_especialista|2026-11-28 13:14'],'solo las del chat, nuevas primero');
eq([r.items[0].mail.para,r.items[0].mail.enCola],['nat@x.com',true],'mail guardado, en cola'); eq(r.items[1].mail,null,'sin mail guardado'); eq(r.items[0].resumen,'lista: Losartán 50','resumen');
// reenvío con mail guardado y adjuntos (uno vencido)
r=vm.runInContext("hubReenviarSolicitud('5491166321616','S_receta',2,'Natalia','¿Pudiste verla?')",ctx);
let m=sent.pop();
eq([r.ok,r.para,r.desde,r.adjuntos,r.adjFaltan],[true,'nat@x.com','lubri@x.com',2,1],'reenvío');
eq([m.to,m.subject,m.attachments.length,/Pudiste verla/.test(m.htmlBody),/Nota del equipo: ¿Pudiste verla\?\n\ncuerpo$/.test(m.body)&&/^Adjuntos que no van/.test(m.body)],['nat@x.com','Recordatorio: Consultorio: receta - Hugo',1,true,true],'mail igual con nota');
// sin mail guardado: se arma con la fila; a la Dra.
r=vm.runInContext("hubReenviarSolicitud('5491166321616','S_derivacion_especialista',3,'Adriana','')",ctx); m=sent.pop();
eq([r.ok,m.to,m.subject,/especialidad: Cardiología/.test(m.body),/Recordatorio de esta solicitud/.test(m.body)],[true,'dra@x.com','Recordatorio: Derivación a especialista - Hugo Prueba Ruiz',true,true],'armado desde la fila');
// prueba: siempre al mail de avisos
r=vm.runInContext("hubReenviarSolicitud('5491166321616','S_derivacion_especialista',2,'Natalia','')",ctx); m=sent.pop();
eq([r.test,m.to,/^\[TEST\] Recordatorio/.test(m.subject)],[true,'nico@x.com',true],'test va a avisos');
// otra persona / otra hoja
r=vm.runInContext("hubReenviarSolicitud('5491166321616','S_receta',3,'Natalia','')",ctx); eq(r.ok,false,'no es de este chat');
r=vm.runInContext("hubReenviarSolicitud('5491166321616','Chats',2,'Natalia','')",ctx); eq(r.ok,false,'solo hojas S_');
r=vm.runInContext("hubSolicitudes('5491166321616')",ctx); eq([r.items[0].reenvios,r.items[0].ultimoReenvio],[1,'2026-11-29 18:40 a nat@x.com'],'cuenta reenvíos');
console.log(ok+' ok, '+fail+' fallas');
// 1.9.294: copia a MAIL_TODO en el reenvío (no si es "a mí" ni en test)
props.MAIL_TODO='todo@x.com'; sent.length=0;
r=vm.runInContext("hubReenviarSolicitud('5491166321616','S_derivacion_especialista',3,'Adriana','')",ctx);
eq(sent.map(x=>x.to+' | '+x.subject.slice(0,22)),['dra@x.com | Recordatorio: Derivaci','todo@x.com | [Para la Dra.] Recorda'],'reenvío con copia a MAIL_TODO');
sent.length=0; vm.runInContext("hubReenviarSolicitud('5491166321616','S_derivacion_especialista',3,'yo','')",ctx);
eq(sent.length,1,'"a mí": sin copia');
eq(/<div[^>]*>Recordatorio de esta solicitud[\s\S]*Nueva solicitud|Recordatorio de esta solicitud[\s\S]*PACIENTE/.test(sent[0].htmlBody+sent[0].body),true,'armado con el formato completo');
console.log(ok+' ok, '+fail+' fallas (copia)');
