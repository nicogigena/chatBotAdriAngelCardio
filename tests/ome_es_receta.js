// 1.9.483, caso real anonimizado (15/12): "Necesito una OME por un medicamento que me hicieron en Lagleyze" con la foto del remedio; la IA tomó otra_orden y preguntó para qué la necesita.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const cat={identificacion:{campos:[{campo:'nombre_apellido'},{campo:'nro_afiliado'}]},otra_orden:{campos:[{campo:'que_necesita'},{campo:'para_que'}]},receta:{campos:[{campo:'primera_consulta'}]}};

const O=(u,r,c0,d0)=>R(`(function(){ LOG=[]; var c=Object.assign({wa_id:'549',tramite:''},${JSON.stringify(c0||{})}), d=${JSON.stringify(d0||{})}, r=${JSON.stringify(r)};
  omeRemedio_(c,d,${JSON.stringify(cat)},r,[{role:'assistant',content:'¿En qué le puedo ayudar?'},{role:'user',content:${JSON.stringify(u)}}]);
  return [r.tramite, r.respuesta, r.pregunta_campo||'', Object.keys(r.datos||{}).join(','), LOG.map(function(x){return x[0];}).join(',')]; })()`);
const caso='Necesito una OME por un medicamento que me hicieron en Lagleyze.\n[envió una foto de un remedio o receta]';
eq(O(caso,{tramite:'otra_orden',respuesta:'Bien, Natalia le va a gestionar la orden. ¿Para qué la necesita?',datos:{que_necesita:'medicamento',nombre_apellido:'Ana Pérez'}}),
  ['receta','Bien, Natalia le va a preparar las recetas. || ¿Ya se atendió alguna vez con la Dra. Angel por PAMI?','primera_consulta','nombre_apellido','ome_es_receta'],'OME por un medicamento: receta');
eq(O('necesito la orden para las gotas del oculista',{tramite:'otra_orden',respuesta:'x'},{},{identificacion:{atendido_dra:'si'}}).slice(0,3),['receta','Bien, Natalia le va a preparar las recetas.',''],'ya se sabe si se atendió: sin pregunta');
// camino feliz que no cambia
eq(O('necesito una orden para la ecografía',{tramite:'estudios',respuesta:'x'})[0],'estudios','orden de un estudio');
eq(O('necesito la OME para la silla de ruedas',{tramite:'otra_orden',respuesta:'x'})[0],'otra_orden','silla de ruedas');
eq(O('necesito una orden para tiras reactivas y la insulina',{tramite:'insumos',respuesta:'x'})[0],'insumos','tiras: insumos');
eq(O('una OME por un medicamento',{tramite:'otra_orden',respuesta:'x'},{tramite:'otra_orden'},{otra_orden:{que_necesita:'andador'}})[0],'otra_orden','ya venía con la orden: no se cambia');
// "OME por un medicamento" cuenta como pedir recetas para recetaSinPedido_
R(`pendientesList_=function(){return [];};`);
eq(R(`(function(){ LOG=[]; var r={tramite:'receta',respuesta:'Bien.'}; recetaSinPedido_({wa_id:'549',tramite:'ficha_clinica'},{_espera:'estudios'},r,[{role:'assistant',content:'¿Algo más?'},{role:'user',content:'también una OME por un medicamento'}]); return r.tramite; })()`),'receta','recetaSinPedido_ no la saca');
console.log('ome_es_receta: '+ok+' ok, '+fail+' falla(s)');
