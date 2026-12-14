// 1.9.482 (A30), caso real anonimizado: pidió órdenes de estudios, en la ficha dijo que toma medicación y la IA abrió una receta; "no necesito recetas" se volvió a ofrecer.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R(`pendientesList_=function(c){ return c.pendientes?JSON.parse(c.pendientes):[]; };`);
const S=(u,r,a,extra)=>R(`(function(){ LOG=[]; var c=Object.assign({wa_id:'549',tramite:'ficha_clinica'},${JSON.stringify(extra||{})}), d={_espera:'estudios'}, r=${JSON.stringify(r)};
  recetaSinPedido_(c,d,r,[{role:'assistant',content:${JSON.stringify(a||'¿Toma algún medicamento todos los días?')}},{role:'user',content:${JSON.stringify(u)}}]);
  return [r.tramite||'', (r.pedidos||[]).join(','), r.respuesta||'', LOG.map(function(x){return x[0];}).join(',')]; })()`);
eq(S('Sí, tomo losartán y atorvastatina',{tramite:'receta',respuesta:'Anoté su medicación. Natalia le va a preparar las recetas. ¿Fuma?'}),['','','Anoté su medicación. ¿Fuma?','receta_sin_pedido'],'toma medicación: no abre receta');
eq(S('No necesito recetas, solo las órdenes',{tramite:'',pedidos:['estudios','receta'],respuesta:'Bien. ¿Fuma?'}),['','estudios','Bien. ¿Fuma?','receta_sin_pedido'],'no necesito recetas');
eq(S('Sí, también necesito las recetas del losartán',{tramite:'receta',respuesta:'Bien, Natalia le va a preparar las recetas.'}),['receta','','Bien, Natalia le va a preparar las recetas.',''],'pidió recetas: sigue');
eq(S('Sí, por favor',{tramite:'receta',respuesta:'Bien.'},'¿Va a necesitar recetas?'),['receta','','Bien.',''],'sí a una pregunta de recetas');
eq(S('Necesito una receta',{tramite:'receta',respuesta:'Bien.'},'¿Algo más?',{tramite:''}),['receta','','Bien.',''],'sin trámite en curso: no se toca');
// contexto: en la ficha de estudios no se pregunta por recetas, y "no necesito recetas" no se insiste
R(`datos_=function(c){ return JSON.parse(c.datos||'{}'); };`);
const X=R(`ctxCharla_({tramite:'ficha_clinica',datos:JSON.stringify({_espera:'estudios'})},{},[{role:'user',content:'no necesito recetas'},{role:'assistant',content:'Bien. ¿Fuma?'},{role:'user',content:'No'}]).join('\\n')`);
eq([/no de recetas/.test(X),/no necesita recetas: no se lo vuelvas/.test(X)],[true,true],'contexto para la IA');
console.log('receta_sin_pedido: '+ok+' ok, '+fail+' falla(s)');
