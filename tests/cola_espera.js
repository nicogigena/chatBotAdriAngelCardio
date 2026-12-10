// 1.9.457: A17, cuánto esperan los mensajes en la cola cuando el candado está ocupado (drenarCola_ deja un registro cola_espera por vuelta y
// metricasHoy suma cantidad, máxima y promedio). B9: los minutos del detalle de solicitudes nunca salen negativos (un control de las 9:33 decía -1).
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:()=>'2026-12-10 10:00'}};
vm.createContext(ctx); ['Code.gs','Metricas.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
const R=s=>vm.runInContext(s,ctx);
// A17: la cola con tres mensajes encolados hace 5, 40 y 95 segundos
R(`var __errs=[], __proc=0, __filas=[]; logError_=function(w,o,c,d){ __errs.push([o,c,d]); }; procesar_=function(){ __proc++; return []; };
 var __ahora=Date.now(); __filas=[[__ahora-95000,'wh','{}'],[__ahora-40000,'wh','{}'],[__ahora-5000,'ia','{"wa":"1"}']];
 colaHoja_=function(){ return { getLastRow:function(){ return __filas.length+1; }, getRange:function(r,c,n,m){ return { getValues:function(){ return __filas.slice(0,n); } }; }, deleteRows:function(a,n){ __filas.splice(0,n); } }; };`);
R('drenarCola_()');
eq(R('__proc'),2,'se procesó la cola');
const reg=R('__errs.filter(function(e){return e[0]==="cola_espera";})');
eq([reg.length, reg[0][1]],[1,'3'],'un solo registro por vuelta, con la cantidad');
eq(/max=95 s · prom=47 s · esperas=95,40,5/.test(reg[0][2]),true,'la máxima, el promedio y cada espera, en segundos');
// sin nada en la cola: no se registra nada
R('__errs.length=0; __filas=[]; drenarCola_()');
eq(R('__errs.length'),0,'cola vacía: sin registro');
// el resumen del día
const err=[[null,'','cola_espera','3','max=95 s · prom=47 s · esperas=95,40,5'],[null,'','cola_espera','1','max=12 s · prom=12 s · esperas=12'],[null,'549','receta_unido','x','y']];
ctx.__e=err;
eq(R('metCola_(__e)'),{n:4,vueltas:2,max:95,prom:38},'metCola_: 4 mensajes, máxima 95 s, promedio 38 s');
eq([R('metMinSeg_(95)'),R('metMinSeg_(40)'),R('metMinSeg_(120)')],['1 min 35 s','40 s','2 min'],'cómo se muestra la demora');
eq(R('MET_NO_ERROR.test("cola_espera")'),true,'no cuenta como error');
// B9: el tramo toma mensajes hasta 2 minutos después de la solicitud; los minutos no pueden quedar negativos
eq(/min: tramo\.length \? Math\.max\(0,/.test(fs.readFileSync(path.join(__dirname,'..','Metricas.gs'),'utf8')),true,'minutos con piso en 0');
console.log('cola_espera: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
