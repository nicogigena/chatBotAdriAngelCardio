// Desde 1.9.346 las recetas son solo por chat: las filas marcadas formulario (o las de recetas en "publico") no valen nunca y las de chat valen siempre.
// RECETA_CHAT ya no existe: ponerla en "no" no trae de vuelta el formulario. Lo que está en prueba (test) fuera de recetas sigue al modo test.
const fs=require('fs'),vm=require('vm');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const props={};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})}, Utilities:{formatDate:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
const reglas=[['si','ROL: asistente'],['publico','RECETAS: se piden con el formulario'],['publico','FORMULARIO YA ENVIADO: ...'],['publico','CAMINO A LA SOLUCIÓN: versión formulario'],['test','CAMINO A LA SOLUCIÓN: versión chat'],['test','RECETAS POR CHAT: las gestiona Natalia'],['test','OTRA COSA EN PRUEBA']];
const tram=[['receta','Natalia','1','primera_consulta','g','Si|No','si','si'],['receta','Natalia','1','formulario_enviado','g','Si|No','no','publico'],['receta','Natalia','1','via_receta','g','','no','publico'],['turno','Pablo','1','motivo','g','','si','si'],['turno','Pablo','1','campo_test','g','','no','test']];
ctx.__h={Reglas:reglas,Tramites:tram};
vm.runInContext(`sheet_=function(n){ var v=__h[n]; return {getLastRow:function(){return v.length+1;}, getRange:function(r,c,nr,nc){ return {getValues:function(){ return v.map(function(x){ return x.slice(0,nc); }); }}; }}; }; TEST_CHAT=false; PUBLICAR_TEST_=false;`,ctx);
const R=c=>vm.runInContext(c,ctx);
eq(R('typeof rcChatOn_'),'undefined','no queda el interruptor');
for (const v of ['si','no','']) {
  props.RECETA_CHAT=v;
  const rg=R('reglas_()');
  eq([/versión chat/.test(rg),/RECETAS POR CHAT/.test(rg),/con el formulario/.test(rg),/FORMULARIO YA ENVIADO/.test(rg),/versión formulario/.test(rg),/OTRA COSA EN PRUEBA/.test(rg),/ROL/.test(rg)],[true,true,false,false,false,false,true],'RECETA_CHAT='+JSON.stringify(v)+': reglas de recetas en versión chat, lo demás en prueba sigue apagado');
  const cat=R('catalogo_()');
  eq([cat.receta.campos.map(f=>f.campo), cat.turno.campos.map(f=>f.campo)],[['primera_consulta'],['motivo']],'RECETA_CHAT='+JSON.stringify(v)+': receta sin formulario');
}
eq(R("claveHoja_('reglas')"),'reglas','una sola caché (ya no hay versión de formulario)');
// marcas propias: chat vale siempre, formulario nunca (no dependen del texto de la regla)
ctx.__h.Reglas=[['si','ROL'],['formulario','REGLA RENOMBRADA del formulario'],['chat','OTRO NOMBRE para el chat'],['test','EN PRUEBA']];
ctx.__h.Tramites=[['receta','Natalia','1','primera_consulta','g','','si','si'],['receta','Natalia','1','formulario_enviado','g','','no','formulario'],['primera_vez','Pablo','1','medicacion','g','','si','si']];
const rg2=R('reglas_()');
eq([/OTRO NOMBRE/.test(rg2),/RENOMBRADA/.test(rg2),/EN PRUEBA/.test(rg2)],[true,false,false],'chat prendida, formulario apagada, test sigue en prueba');
eq(R('catalogo_()').receta.campos.map(f=>f.campo),['primera_consulta'],'trámite: formulario apagado');
console.log(ok+' ok, '+fail+' fallas');
