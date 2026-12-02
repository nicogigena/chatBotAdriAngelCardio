const fs=require('fs'),vm=require('vm');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,JSON.stringify(a),JSON.stringify(b));} };
const d=[['nro_afiliado','par','nombre_apellido','dni','fecha_nacimiento','faltan','telefono','telefonos'],
['157971321177','00','Adriana Angel','12345678','01/02/1960','','1140001111',''],
['157971321173','01','Ángel Gómez Rodríguez','23456789','03/04/1950','peso','',''],
['157971321179','00','María Adriana López','36182547','05/06/1945','','','5491181609377'],
['157971321170','00','Pérez de San Román Susana Carmen','91408686','14/01/1949','','','']];
const sh={getLastRow:()=>d.length,getLastColumn:()=>8,getDataRange:()=>({getDisplayValues:()=>d.map(r=>r.map(String))}),getRange:(r,c,nr,nc)=>({getValues:()=>d.slice(r-1,r-1+nr)})};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,Utilities:{formatDate:()=>''},PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx); ctx.__sh=sh;
vm.runInContext("assertOwner_=function(){}; ss_=function(){return {getSheetByName:function(){return __sh;}};}; catalogo_=function(){return {primera_vez:{campos:[]}}};",ctx);
const B=q=>{ctx.__q=q; return vm.runInContext('hubBuscarFichas(__q)',ctx);};
const nom=q=>B(q).items.map(x=>x.nombre);
eq(nom('angel adriana')[0],'Adriana Angel','orden invertido primero');
eq(nom('ANGEL ADRIANA').length,1,'solo la que tiene las dos (María Adriana López no tiene angel)');
eq(nom('adrina angel')[0],'Adriana Angel','una letra de menos');
eq(nom('adri ang')[0],'Adriana Angel','comienzos');
eq(nom('angel').length,2,'angel: Adriana Angel y Ángel Gómez');
eq(nom('12.345.678'),['Adriana Angel'],'DNI con puntos');
eq(nom('1181609377'),['María Adriana López'],'teléfono de telefonos');
eq(nom('san roman'),['Pérez de San Román Susana Carmen'],'apellido compuesto sin tildes');
eq(nom('susana perez')[0],'Pérez de San Román Susana Carmen','nombre y apellido');
eq(B('a').items.length,0,'muy corto');
ctx.__f=2; const f=vm.runInContext('hubFichaSola(__f)',ctx);
eq([f.ok,f.datos.identificacion.nombre_apellido,f.datos.identificacion.nro_afiliado,f.sinChat],[true,'Adriana Angel','157971321177',true],'ficha sola');
console.log(ok+' ok, '+fail+' fallas');
