// Recetas y órdenes emitidas: plantillas fijas (receta_emitida, orden_emitida) que salen igual con la ventana de 24 h abierta o cerrada.
// Caso real: Natalia programó avisos de "se emitieron las recetas por 3 meses" y "se emitió la orden de oftalmología"; con la ventana
// cerrada salían como "Tenemos un mensaje para usted, toque el botón" (dos mensajes, y si no tocaba no se enteraba).
const fs=require('fs'),vm=require('vm');
let rows=[['id','wa_id','cuando_ts','cuando','texto','sobre','creado_por','creado_ts','estado','detalle']], api=[], log=[];
const sheet={appendRow:r=>rows.push(r),getLastRow:()=>rows.length,getLastColumn:()=>rows[0].length,getRange:(r,c,n,m)=>({getValues:()=>rows.slice(r-1,r-1+(n||1)).map(x=>x.slice(c-1,c-1+(m||1))),getValue:()=>rows[r-1][c-1],setValue(v){rows[r-1][c-1]=v;return this;},setFontWeight(){return this;},setValues(vv){vv.forEach((x,i)=>x.forEach((y,j)=>rows[r-1+i][c-1+j]=y));return this;}})};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:k=>({PLANTILLA_PROGRAMADO:'aviso_mensaje'})[k]||null,getProperties:()=>({PLANTILLA_PROGRAMADO:'aviso_mensaje'})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},LockService:{getScriptLock:()=>({waitLock(){},tryLock:()=>true,releaseLock(){}})},Utilities:{formatDate:()=>'03/12/2026 09:00'},Session:{getActiveUser:()=>({getEmail:()=>'equipo@x.com'})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname,'..','Code.gs'),'utf8'),ctx);
ctx.__sh=sheet; ctx.__api=api; ctx.__log=log;
vm.runInContext(`assertOwner_=function(){}; ss_=function(){return {getSheetByName:function(){return __sh;}};}; var __abierta=true; prop_=function(k){return k==='PLANTILLA_PROGRAMADO'?'aviso_mensaje':'';};
 chatRow_=function(wa){return wa==='0'?null:{sh:{},row:2};}; readChat_=function(){return {wa_id:'5491100000000',ultimo_in_ts:Date.now()-(__abierta?3600000:30*3600000)};};
 api_=function(b){__api.push(b);return {ok:true,id:'w'+__api.length};}; out_=function(ctx,tipo,texto,r,orig){__log.push([tipo,texto,ctx._quien||''])}; saveChat_=function(){}; bump_=function(){};
 enviarTextoEquipo_=function(wa,t){__api.push({texto:t});return {ok:true};}; enviarConAvisoEquipo_=function(wa,t){__api.push({aviso:t});return {ok:true};}; logError_=function(){};`,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
const R=x=>vm.runInContext(x,ctx);
// texto tal como llega
eq(R("textoListo_('receta','los próximos 3 meses','','Natalia')"),'Hola, le escribe Natalia del consultorio de la Dra. Angel. Ya se emitieron sus recetas. Las puede retirar en cualquier farmacia de la red PAMI. Si tiene alguna duda, puede responder este mensaje.','receta: texto final (1.9.370: sin decir cuáles)');
eq(R("textoListo_('orden','oftalmología','','Natalia')").indexOf('Ya se emitió su orden de oftalmología. Para usarla, pida un turno'),R("textoListo_('orden','oftalmología','','Natalia')").indexOf('Ya se emitió'),'orden: texto final');
eq(R("firmaListo_('Pablo (Nico)')"),'Pablo','firma: Pablo (Nico) firma Pablo');
eq(R("firmaListo_('Sin firma')"),'el equipo','sin firma: el equipo');
eq(R("firmaListo_('*Natalia:*')"),'Natalia','firma con asteriscos');
eq(R("paramsListo_('orden','cardiología,\\n neumonología  y espirometría','','Natalia')[1]"),'cardiología, neumonología y espirometría','sin saltos de línea en la variable');
// envío directo desde el hub
let r=R("hubSendListo('549','Levotiroxina por 3 meses','', 'Nico','receta','Natalia')"); eq(r.ok,true,'hub: receta sale');
eq([api[0].template.name,api[0].template.components[0].parameters.map(p=>p.text)],['receta_emitida',['Natalia']],'hub: plantilla y parámetros');
eq([log[0][0],log[0][2],/sus recetas\. Las puede/.test(log[0][1])],['template','Nico',true],'hub: queda registrado con quién escribió');
eq(R("hubSendListo('549','','','','orden','Natalia').ok"),false,'orden sin detalle: no');
R("hubSendListo('549','Ya está su traslado','su solicitud de traslado','','','Pablo')"); eq([api[1].template.name,api[1].template.components[0].parameters.map(p=>p.text)],['gestion_lista',['su solicitud de traslado','Ya está su traslado']],'otra cosa: sigue con gestion_lista');
// programados: igual con ventana abierta o cerrada
api.length=0;
eq(R("hubProgramar('549','los próximos 3 meses','Natalia',"+(Date.now()+3600000)+",'receta').ok"),true,'programa receta');
eq(rows[0][10],'tipo','agrega la columna tipo a la hoja vieja');
R("hubProgramar('549','oftalmología','Natalia',"+(Date.now()+3600000)+",'orden')");
R("hubProgramar('549','*Natalia:*\\n\\nRecuerde traer los estudios','',"+(Date.now()+3600000)+")");
const it=R("hubProgramados('549')"); eq([it.items.length,it.items[0].tipo,/sus recetas\. Las puede/.test(it.items[0].texto),!!it.listos.receta],[3,'receta',true,true],'lista: muestra cómo va a llegar');
rows[1][2]=rows[2][2]=rows[3][2]=Date.now()-1000;
R("__abierta=true; enviarProgramados_()"); eq([api[0].template&&api[0].template.name,rows[1][8],rows[1][9]],['receta_emitida','enviado','plantilla receta_emitida'],'ventana abierta: igual sale la plantilla');
eq(api[2].texto!==undefined,true,'mensaje común con ventana abierta: texto');
rows.push(['x','549',Date.now()-1000,'','oftalmología','Natalia','',0,'pendiente','','orden']);
R("__abierta=false; enviarProgramados_()"); eq([api[3].template&&api[3].template.name,api[3].template.components[0].parameters[0].text,rows[4][8]],['orden_emitida','Natalia','enviado'],'ventana cerrada: la misma plantilla, sin aviso ni cola');
eq(api.filter(x=>x.aviso!==undefined).length,0,'nunca el aviso con botón para recetas u órdenes');
// 1.9.415: recetas por 3 meses, diferidas mes a mes (plantilla receta_emitida_3meses), desde el hub y programadas
api.length=0;
eq(R("hubSendListo('549','','', 'Nico','receta3','Natalia').ok"),true,'hub: recetas por 3 meses salen sin detalle');
eq([api[0].template.name,api[0].template.components[0].parameters.map(p=>p.text)],['receta_emitida_3meses',['Natalia']],'3 meses: plantilla y solo la firma');
eq(/por un periodo de 3 meses\. Se encuentran/.test(R("textoListo_('receta3','','','Natalia')")),true,'3 meses: el texto lo dice');
eq(R("hubProgramar('549','','Natalia',"+(Date.now()+3600000)+",'receta3').ok"),true,'3 meses: se puede programar sin texto');
const it3=R("hubProgramados('549')"), p3=it3.items.filter(x=>x.tipo==='receta3')[0];
eq([!!p3,p3&&p3.sobre,!!it3.listos.receta3],[true,'recetas por 3 meses',true],'3 meses: en la lista de programados, con su vista previa');
console.log(ok+' ok, '+f+' fallas');
