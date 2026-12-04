const fs=require('fs'),vm=require('vm');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,RegExp,isNaN,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},Utilities:{formatDate:(d)=>'25/11/2026'}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
let ok=0,fail=0;const eq=(a,b,n)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{fail++;console.log('FALLA',n,JSON.stringify(a),'!=',JSON.stringify(b));}};
vm.runInContext(`
assertOwner_=function(){}; chatRow_=function(){return {sh:{},row:2};};
readChat_=function(){return {wa_id:'549',tramite:'receta',datos:JSON.stringify({identificacion:{nombre_apellido:'Irma Castro',nro_afiliado:'178417841784',par:'01'},receta:{x:'1'}})};};
catalogo_=function(){return {identificacion:{campos:[]},receta:{campos:[]}};}; pendientesList_=function(){return [];};
hubFichasIdx_=function(){return [{afil:'178417841784',nombre:'IRMA CASTRO',tels:['549']},{afil:'142293520926',nombre:'FUNES, ERNESTO RAUL',tels:['549']}];};
fichaFila_=function(id){ return id.nro_afiliado==='142293520926'?{row:467,o:{nro_afiliado:'142293520926',par:'00',dni:'18273911',peso:'95 kg'}}:{row:470,o:{nro_afiliado:'178417841784'}}; };
ss_=function(){return {getSheetByName:function(n){ if(n!=='R_datos') return null; return {getLastRow:function(){return 2;},getDataRange:function(){return {getValues:function(){return [['fecha','wa_id','t','datos'],['x','549','derivacion_especialista',JSON.stringify({identificacion:{nombre_apellido:'Ernesto Raul Funes',nro_afiliado:'142293520926',quien_escribe:'familiar: Irma Castro, esposa'},derivacion_especialista:{especialidad:'Dermatología'}})]];}};}};}};};
`,ctx);
let r=vm.runInContext("hubFicha('549')",ctx);
eq(r.pacientes.length,2,'dos pacientes'); eq(r.otro,false,'por defecto la del chat'); eq(r.datos.receta.x,'1','datos del chat');
r=vm.runInContext("hubFicha('549','142293520926')",ctx);
eq(r.otro,true,'otro paciente'); eq(r.datos.identificacion.nombre_apellido,'Ernesto Raul Funes','identificación del respaldo'); eq(r.datos.identificacion.dni,'18273911','dni de la ficha'); eq(r.datos.derivacion_especialista.especialidad,'Dermatología','trámite del respaldo'); eq(r.fichaHoja.campos.peso,'95 kg','ficha del elegido'); eq(r.tramite,'','sin trámite en curso');
console.log(ok+' ok, '+fail+' fallas');
