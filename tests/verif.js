const fs=require('fs'),vm=require('vm');const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},putAll(){},getAll(){return{}},remove(){}})},
 Utilities:{formatDate:()=>'26'}};
vm.createContext(ctx);vm.runInContext(code,ctx);
ctx.__vals=[['Nro. de Beneficio','Grado de Parentesco','Apellido y Nombre','Tipo Documento','Nro. Documento','Fecha de Nacimiento','Modulos'],
 ['152621871122','00','JUANEZ JUANA','DNI','1','09/04/1945',1]];
vm.runInContext(`sheet_=function(){return{getLastRow:function(){return __vals.length},getLastColumn:function(){return 7},getRange:function(){return{getValues:function(){return __vals}}}}};`,ctx);
let ok=0,f=0;const eq=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{f++;console.log('FALLA',m,JSON.stringify(a),JSON.stringify(b));}};
const R=s=>vm.runInContext(s,ctx);
eq(R(`(function(){var id={nombre_apellido:'Juana Juanez',nro_afiliado:'15262187112200'};validarAfiliado_(id);return [id.verif_afiliado,preguntaVerif_(id)];})()`),['OK',''],'coincide: no dice nada');
eq(R(`(function(){var id={nombre_apellido:'Pedro Gomez',nro_afiliado:'15262187112200'};validarAfiliado_(id);var a=preguntaVerif_(id);validarAfiliado_(id);return [id.verif_afiliado,a,preguntaVerif_(id)];})()`),['NOMBRE_DISTINTO','verif_nombre',''],'nombre distinto: pregunta una sola vez');
eq(R(`(function(){var id={nombre_apellido:'Pedro Gomez',nro_afiliado:'999999999999'};validarAfiliado_(id);return [id.verif_afiliado,preguntaVerif_(id)];})()`),['FUERA_PADRON','verif_fuera'],'fuera de padrón');
eq(R(`(function(){var id={nro_afiliado:'15262187112200'};validarAfiliado_(id);var a=id.verif_afiliado;id.nombre_apellido='Juana J';validarAfiliado_(id);return [a,id.verif_afiliado];})()`),['','OK'],'sin nombre espera');
ctx.__vals=[ctx.__vals[0]];
eq(R(`(function(){var id={nombre_apellido:'X',nro_afiliado:'999999999999'};validarAfiliado_(id);return id.verif_afiliado;})()`),'','sin padrón no marca');
console.log('verif: '+ok+' ok, '+f+' fallas');
