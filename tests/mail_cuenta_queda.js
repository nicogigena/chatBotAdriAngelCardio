// 1.9.539: MAIL_CUENTA se queda en Propiedades (PROP_QUEDAN). colaWebhook la lee cada minuto: si propiedadesOrdenar la pasaba a Config, la planilla
// se abría cada 2 minutos solo para leerla. Y con ella en Propiedades, prop_ no abre la hoja Config.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fa=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {fa++; console.log('FALLA',m,'\n got',JSON.stringify(a),'\n exp',JSON.stringify(b));} };
const props={MAIL_CUENTA:'consultorio@ejemplo.com'};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,getProperties:()=>props})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=s=>vm.runInContext(s,ctx);
eq(R("PROP_QUEDAN.test('MAIL_CUENTA')"),true,'MAIL_CUENTA se queda en Propiedades');
eq(R("PROP_QUEDAN.test('MAIL_SOPORTE')"),false,'otras de mail siguen pudiendo ir a Config');
R("var __cfg=0; configHoja_=function(){ __cfg++; return {}; };");
eq(R("mailCuenta_()"),'consultorio@ejemplo.com','la lee de Propiedades');
eq(R("__cfg"),0,'sin abrir la hoja Config');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
