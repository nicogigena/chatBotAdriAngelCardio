const fs=require('fs'),vm=require('vm');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,RegExp,isNaN,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:(d)=>'29/11/2026'},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
let ok=0,fail=0;const eq=(a,b,n)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{fail++;console.log('FALLA',n,JSON.stringify(a),'!=',JSON.stringify(b));}};
const HUGO={"derivacion_especialista":{"especialidad":"Dermatología","motivo":"granos"},"identificacion":{"nombre_apellido":"Hugo Prueba Ruiz","nro_afiliado":"no lo tiene a mano (pendiente)","mail":"hugoprueba@live.com.ar","quien_escribe":"paciente"},"_wa":"5491166321616","_espera":"derivacion_especialista","ficha_clinica":{"sexo":"Masculino","peso":"75 kg","altura":"1,70 m","tabaquismo":"Nunca"}};
function armar(fila, datos, tramite){
  ctx.__hd=['nro_afiliado','par','nombre_apellido','dni','fecha_nacimiento','faltan','telefonos','sexo','peso','altura','tabaquismo'];
  ctx.__row=fila.slice(); ctx.__escrito={}; ctx.__chat={wa_id:'5491166321616',tramite:tramite,pendientes:'',datos:JSON.stringify(datos)};
  vm.runInContext(`
  assertOwner_=function(){}; bump_=function(){}; guardarPaciente_=function(){}; validarAfiliado_=function(){};
  chatRow_=function(){return {sh:{},row:2};}; readChat_=function(){return __chat;}; writeChat_=function(sh,r,c){__chat=c;};
  catalogo_=function(){return {identificacion:{campos:[]},derivacion_especialista:{campos:[]},ficha_clinica:{campos:[{campo:'sexo',obl:true},{campo:'peso',obl:true},{campo:'altura',obl:true},{campo:'tabaquismo',obl:true}]}};};
  var __sh={getLastRow:function(){return 5;},getLastColumn:function(){return __hd.length;},
    getRange:function(r,c,n,m){ return { getValues:function(){ return r===1?[__hd]:[__row]; }, setValue:function(v){ __escrito[__hd[c-1]]=v; __row[c-1]=v; return this; }, setNumberFormat:function(){return this;}, setFontWeight:function(){return this;} }; } };
  ss_=function(){return {getSheetByName:function(n){return n==='Fichas'?__sh:null;}};};
  `,ctx);
}
// Ficha completa en la hoja (sin teléfono): queda vinculada, se anota el teléfono y pasa a la derivación
armar(['150399999999','00','PRUEBA RUIZ HUGO','4197970','05/05/1945','','','Masculino','75','1,70','Nunca'], HUGO, 'ficha_clinica');
let r=vm.runInContext("hubVincularFicha('5491166321616',4)",ctx), c=ctx.__chat, d=JSON.parse(c.datos), id=d.identificacion;
eq([r.ok,r.faltan,r.tramite,r.espera],[true,[],'derivacion_especialista','derivacion_especialista'],'completa: sigue la derivación');
eq([id.nro_afiliado,id.par,id.dni,id.fecha_nacimiento,id.nombre_apellido],['150399999999','00','4197970','05/05/1945','Hugo Prueba Ruiz'],'identificación de la ficha');
eq(/^si/.test(id.ficha_clinica),true,'ficha marcada'); eq(d.ficha_clinica,undefined,'se borra la ficha a medias'); eq(d._espera,undefined,'sin espera');
eq(ctx.__escrito.telefonos,'5491166321616','teléfono anotado'); eq(ctx.__escrito.peso,undefined,'no pisa lo de la hoja');
// Ficha a la que le faltan datos: se completan con lo del chat
armar(['150399999999','00','Hugo Prueba','','','sexo, peso','5491100000000','','','1,70','Nunca'], HUGO, 'ficha_clinica');
r=vm.runInContext("hubVincularFicha('5491166321616',4)",ctx); c=ctx.__chat; d=JSON.parse(c.datos);
eq([r.ok,r.faltan,r.tramite],[true,[],'derivacion_especialista'],'se completó con el chat');
eq([ctx.__escrito.sexo,ctx.__escrito.peso,ctx.__escrito.telefonos,ctx.__escrito.faltan],['Masculino','75 kg','5491100000000, 5491166321616',''],'celdas vacías, teléfono sumado, faltan recalculado');
// Le sigue faltando algo: el bot pregunta solo eso
armar(['150399999999','00','Hugo Prueba Ruiz','','','','','','','',''], {identificacion:{nombre_apellido:'Hugo Prueba Ruiz'},_espera:'derivacion_especialista',ficha_clinica:{sexo:'Masculino'}}, 'ficha_clinica');
r=vm.runInContext("hubVincularFicha('5491166321616',4)",ctx); d=JSON.parse(ctx.__chat.datos);
eq([r.faltan,r.tramite,d._espera],[['peso','altura','tabaquismo'],'ficha_clinica','derivacion_especialista'],'incompleta: sigue la ficha');
// Nombre distinto: vale el de la ficha
armar(['150399999999','00','Pérez Ana','','','','','Femenino','60','1,60','Nunca'], {identificacion:{nombre_apellido:'Juan Lopez'}}, '');
r=vm.runInContext("hubVincularFicha('5491166321616',4)",ctx); d=JSON.parse(ctx.__chat.datos);
eq([r.ok,d.identificacion.nombre_apellido,r.tramite],[true,'Pérez Ana',''],'nombre de la ficha');
// Ficha sin afiliado
armar(['','','Pérez Ana','','','','','','','',''], {identificacion:{}}, '');
r=vm.runInContext("hubVincularFicha('5491166321616',4)",ctx); eq(r.ok,false,'sin afiliado: error');
console.log(ok+' ok, '+fail+' fallas');
