// Caso real (anonimizado): un yerno escribe por su suegra. A "¿Cómo se llama usted, y para quién es la consulta?" contestó su nombre y la IA lo
// guardó como el del paciente; el padrón avisó que no coincidía, confirmó "está bien", se creó la ficha a su nombre con el afiliado de la suegra
// y, cuando dio el nombre de ella, el bot lo tomó como conflicto y lo derivó a Soporte.
const fs=require('fs'),vm=require('vm'),path=require('path');
let fichas=[['nro_afiliado','par','nombre_apellido','telefonos','info'],['150000000001','00','Juan Prueba','5491100000002','cargada por el bot']];
const hoja={getLastRow:()=>fichas.length,getLastColumn:()=>fichas[0].length,getRange:(r,c,n,m)=>({getValues:()=>fichas.slice(r-1,r-1+(n||1)).map(x=>x.slice(c-1,c-1+(m||1))),setValue(v){fichas[r-1][c-1]=v;return this;}})};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},Utilities:{formatDate:()=>'02/12/2026'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
ctx.__h=hoja; vm.runInContext("ss_=function(){return {getSheetByName:function(){return __h;}};}; logError_=function(){}; prop_=function(){return '';};",ctx);
const R=x=>vm.runInContext(x,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
const preg=[{role:'assistant',content:'Entiendo. ¿Cómo se llama usted, y para quién es la consulta?'},{role:'user',content:'Juan Prueba\nLa consulta es para mi suegra'}];
// 1) el nombre de quien escribe no queda como el del paciente
let r=R(`var d={identificacion:{quien_escribe:'familiar'}}, r={datos:{nombre_apellido:'Juan Prueba'}}; nombreDeQuienEscribe_(d,r,${JSON.stringify(preg)}); r`);
eq([r.datos.nombre_apellido,r.datos.quien_escribe],[undefined,'familiar: Juan Prueba'],'contestó su propio nombre: va a quien escribe');
r=R(`var d={identificacion:{quien_escribe:'familiar: Juan Prueba, yerno'}}, r={datos:{nombre_apellido:'Juan Prueba'}}; nombreDeQuienEscribe_(d,r,[]); r`);
eq(r.datos.nombre_apellido,undefined,'el nombre del que escribe, ya anotado: no pasa a paciente');
r=R(`var d={identificacion:{quien_escribe:'familiar: Juan Prueba, yerno'}}, r={datos:{nombre_apellido:'Ana Prueba'}}; nombreDeQuienEscribe_(d,r,[{role:'assistant',content:'¿Cómo se llama su suegra?'}]); r`);
eq(r.datos.nombre_apellido,'Ana Prueba','el nombre de la persona atendida sí se guarda');
r=R(`var d={identificacion:{quien_escribe:'paciente'}}, r={datos:{nombre_apellido:'Juan Prueba'}}; nombreDeQuienEscribe_(d,r,${JSON.stringify(preg)}); r`);
eq(r.datos.nombre_apellido,'Juan Prueba','si escribe el propio paciente, su nombre es el del paciente');
// 2) el aviso de "no coincide" a un familiar pide el nombre del paciente
eq(R("preguntaVerif_({verif_afiliado:'NOMBRE_DISTINTO',quien_escribe:'familiar: Juan Prueba'})"),'verif_nombre_familiar','familiar: se le pide el nombre de quien se atiende');
eq(R("preguntaVerif_({verif_afiliado:'NOMBRE_DISTINTO',quien_escribe:'paciente'})"),'verif_nombre','paciente: como antes');
eq(/nombre y apellido completos de la persona que se va a atender/.test(R("TXT.verif_nombre_familiar")),true,'texto claro, sin "está bien"');
// 3) la ficha que creó el bot con el nombre equivocado se corrige, no se deriva
const C=`{wa_id:'5491100000002',datos:JSON.stringify({_frow:2,_nomPrevio:'Juan Prueba'})}`;
eq(R(`fichaPropiaRenombrar_(${C},{nombre_apellido:'Ana Prueba',par:'00'},'150000000001')`),true,'la ficha propia se renombra');
eq([fichas[1][2],/nombre corregido/.test(fichas[1][4])],['Ana Prueba',true],'queda con el nombre bueno y anotado');
fichas[1][2]='Juan Prueba';
eq(R(`fichaPropiaRenombrar_({wa_id:'5491199999999',datos:JSON.stringify({_frow:2,_nomPrevio:'Juan Prueba'})},{nombre_apellido:'Ana Prueba'},'150000000001')`),false,'de otro teléfono: no se toca');
eq(R(`fichaPropiaRenombrar_(${C},{nombre_apellido:'Ana Prueba',par:'01'},'150000000001')`),false,'otro parentesco (titular y pareja): no se toca');
eq(R(`fichaPropiaRenombrar_({wa_id:'5491100000002',datos:JSON.stringify({_frow:2})},{nombre_apellido:'Ana Prueba'},'150000000001')`),false,'sin nombre anterior corregido: no se toca');
// 4) el flujo entero de la ficha: ya no pregunta ni deriva
R("fichasIndice_=function(){return [['150000000001','juan prueba','','00']];};");
eq(R(`(function(){ var c=${C}, id={nombre_apellido:'Ana Prueba',nro_afiliado:'150000000001',par:'00'}; var v=fichaVincular_(c,id); return [v,id.ficha_clinica]; })()`),['','si (planilla)'],'fichaVincular_: queda vinculada, sin "confirme" ni Soporte');
console.log(ok+' ok, '+f+' fallas');
