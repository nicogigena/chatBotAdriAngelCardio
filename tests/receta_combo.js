// 1.9.453, caso real (anonimizado): mandó las cajas de Alpertan D (valsartán + hidroclorotiazida) 160/12,5 y de Somit, y escribió "Alpertan D 160/12.5,
// Paliax valsartan 160, Sommit 10", uno por día cada uno. El resumen salió solo con Alpertan y Somit: rcMismo_ tomaba el Paliax (valsartán solo) como
// el Alpertan D (comparten "valsartan" y el 160). Una combinación y un remedio de una sola droga, con marcas distintas, no son el mismo.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const props={GEMINI_KEY:'x'};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'3':f==='dd/MM'?'09/12':'2026-12-09 10:00', base64Encode:()=>''}};
vm.createContext(ctx); ['Code.gs','Medicamentos.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
ctx.__env=[]; ctx.__ia=[]; ctx.__fotos={}; ctx.__sesion=[]; ctx.__roles=[];
vm.runInContext(`
 TEST_CHAT=true; __errs=[]; logError_=function(w,o,c,d){ __errs.push(o+'|'+c); };
 botText_=function(c,t){__env.push(t);return true;}; botButtons_=function(c,t,b){__env.push(t+' ['+b.map(function(x){return x.title}).join('|')+']');return true;};
 iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ __roles.push(rol); return __ia.shift()||{}; };
 txt_=function(k){return TXT[k]||k;};
 rcLeer_=function(w,mid){ var x=__fotos[mid]; if(!x) return {tipo:'',medico:'',items:[]}; return {tipo:'caja',medico:'',items:x.map(rcLimpio_)}; };
 rcFotosSesion_=function(){return __sesion.slice();}; guardarSolicitud_=function(){}; guardarPaciente_=function(){}; iaHistorial_=function(){return [];};
 catalogo_=function(){return {receta:{destino:'Natalia',campos:[{campo:'primera_consulta',obl:true}]}, identificacion:{campos:[]}};};
`,ctx);
const R=(code)=>vm.runInContext(code,ctx);
const DIR='Calle Falsa 742';
const chat=(extra)=>{ ctx.__C={c:{wa_id:'5491100000012',tramite:'receta',sesion_ts:1,datos:JSON.stringify(Object.assign({identificacion:{nombre_apellido:'Paciente De Prueba',atendido_dra:'si',quien_escribe:'hija'},receta:{primera_consulta:'Si'},insumos:{que_necesita:'cama ortopédica',domicilio_entrega:DIR}},extra||{}))}}; ctx.__env.length=0; ctx.__roles.length=0; ctx.__ia.length=0; R('__errs.length=0'); };
const P=(t,f)=>{ ctx.__env.length=0; ctx.__t=t; ctx.__f=f||''; const r=R('recetaChatPaso_(__C,__t,__f)'); return {r:r, env:ctx.__env.slice()}; };
const stCorto=(cola)=>({lista:[],cola:cola,actual:null,paso:'corto',modo:'junto',adjs:[],dias:'',diasTxt:'',repDias:0,fotos:[],preguntaSig:'x'});
chat({insumos:{}});
const A={droga:'ALPERTAN D 160/12,5 (valsartán + hidroclorotiazida)',principio:'valsartan + hidroclorotiazida',genFoto:true,mg:'160 mg',forma:'comprimidos',x_caja:'30',foto:'si',_pq:{por_dia:1}};
const S={droga:'SOMIT (zolpidem)',principio:'zolpidem',genFoto:true,mg:'10 mg',forma:'comprimidos',x_caja:'30',foto:'si',_pq:{por_dia:1}};
ctx.__st=stCorto([A,S]); R('rcGuardar_(__C.c,__st)');
const T='Alpertan D 160/12.5\n1 cada 24 hs\n\nPaliax valsartan 160\n1 cada 24 hs\n\nSommit 10\nZoldipem 10mg\n1 cada 24 hs';
const M=(a,b)=>R('rcMismo_('+JSON.stringify(a)+','+JSON.stringify(b)+')');
eq([M({droga:'Paliax valsartan',mg:'160'},A),M({droga:'Valsartan',principio:'valsartan',mg:'160'},A)],[false,false],'Paliax (valsartán solo) no es el Alpertan D (valsartán + hidroclorotiazida)');
eq([M({droga:'Alpertan D',mg:'160/12.5'},A),M({droga:'Exforge',mg:'5'},{droga:'Exforge (amlodipina + valsartan)',principio:'amlodipina + valsartan',mg:'5'}),M({droga:'Coroval (amlodipina)',principio:'amlodipina',mg:'5'},{droga:'Amlodipina',mg:'5'})],[true,true,true],'camino de siempre: la misma marca (aunque mal escrita) y la misma droga sola siguen siendo el mismo');
// el caso entero: la respuesta nombra uno nuevo, con todos los datos, y el resumen tiene los tres. El lector puede devolverlos en cualquier orden.
[[0,1,2],[1,0,2]].forEach(function(ord){
  const Ai=Object.assign({},A,{indico:'Dra. Angel'}), Si=Object.assign({},S,{indico:'Dra. Angel'});
  chat({insumos:{}}); ctx.__st=stCorto([Ai,Si]); ctx.__st.dias='no sabe'; R('rcGuardar_(__C.c,__st)');
  const its=[{droga:'Alpertan D',mg:'160/12.5',por_dia:'1 cada 24 hs'},{droga:'Paliax',generico:'valsartan',mg:'160',forma:'comprimidos',x_caja:'30',por_dia:'1 cada 24 hs',indico:'Dra. Angel'},{droga:'Sommit',generico:'zolpidem',mg:'10',por_dia:'1 cada 24 hs'}];
  ctx.__ia.push({items:ord.concat([2]).slice(0,3).map(i=>its[i])});
  ctx.__env.length=0; P(T);
  const todos=R('rcEstado_(__C.c)').lista.concat(R('rcEstado_(__C.c)').cola).map(x=>x.droga.split(' ')[0].toLowerCase());
  eq([todos.indexOf('paliax')>=0,todos.filter(x=>/^alpertan/.test(x)).length,todos.filter(x=>/^som/.test(x)).length],[true,1,1],'orden '+ord.join(',')+': quedan el Alpertan, el Paliax y un solo Somit');
});
// el lector de respuestas se olvida del que no estaba en la lista: la red lo agrega igual
{ const Ai=Object.assign({},A,{indico:'Dra. Angel'}), Si=Object.assign({},S,{indico:'Dra. Angel'});
  chat({insumos:{}}); ctx.__st=stCorto([Ai,Si]); R('rcGuardar_(__C.c,__st)'); ctx.__roles.length=0;
  ctx.__ia.push({items:[{droga:'Alpertan D',por_dia:'1 cada 24 hs'},{droga:'Somit',por_dia:'1 cada 24 hs'}]});
  ctx.__ia.push({items:[{droga:'Alpertan D',mg:'160/12.5'},{droga:'Paliax',generico:'valsartan',mg:'160'},{droga:'Sommit',generico:'zolpidem',mg:'10'}]});
  P(T);
  const n=R('rcEstado_(__C.c)').cola.concat(R('rcEstado_(__C.c)').lista).map(x=>x.droga.split(' ')[0].toLowerCase());
  eq([ctx.__roles,n.indexOf('paliax')>=0,n.length],[['receta_corta','receta_lista'],true,3],'el lector no devolvió el Paliax: se relee como lista y se agrega (sin duplicar el Somit)'); }
// camino de siempre: contesta solo lo que se le preguntó, sin nombres nuevos: una sola lectura
{ chat({insumos:{}}); ctx.__st=stCorto([Object.assign({},A),Object.assign({},S)]); R('rcGuardar_(__C.c,__st)'); ctx.__roles.length=0;
  ctx.__ia.push({items:[{droga:'Alpertan D',por_dia:'1 por día'},{droga:'Somit',por_dia:'1 a la noche'}]});
  P('Alpertan uno por día\nSomit 1 a la noche, me los dio la doctora');
  eq(ctx.__roles,['receta_corta'],'sin nombres nuevos no hay segunda lectura'); }
console.log('receta_combo: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
