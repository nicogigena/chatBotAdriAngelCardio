// Turnos: Pablo necesita la fecha de nacimiento para dar el turno. La completa el padrón; si el paciente está fuera de cápita,
// el bot la pide al final del turno (primera vez y control), y en los demás trámites sigue siendo opcional. Catálogo real de config/tramites.csv.
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const store={};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},Utilities:{formatDate:()=>'02/12/2026'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
ctx.__h=hoja; vm.runInContext("sheet_=function(){return __h;}; prop_=function(){return '';};",ctx);
const R=x=>vm.runInContext(x,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
R("var CAT=catalogo_();");
const falta=(t,d)=>R(`faltantes_(CAT,${JSON.stringify(d)},'${t}').map(function(x){return x.f.campo;})`);
const id={quien_escribe:'paciente',nombre_apellido:'Ana Prueba',nro_afiliado:'150000000000',ficha_clinica:'si (bot)'};
eq(falta('primera_vez',{identificacion:id,primera_vez:{modalidad:'Virtual',disponibilidad:'cualquier día'}}),['fecha_nacimiento'],'primera vez fuera de padrón: falta la fecha, al final');
eq(falta('primera_vez',{identificacion:Object.assign({fecha_nacimiento:'01/02/1945'},id),primera_vez:{modalidad:'Virtual',disponibilidad:'cualquier día'}}),[],'con la fecha del padrón: no se pregunta');
eq(falta('control',{identificacion:id,control:{motivo_control:'rutina',modalidad:'virtual',disponibilidad:'martes'}}),['fecha_nacimiento'],'control: también');
eq(falta('primera_vez',{identificacion:id,primera_vez:{}}).indexOf('fecha_nacimiento'),2,'va después de lo del turno (modalidad y disponibilidad primero)');
eq(R("CAT.primera_vez.campos.some(function(x){return x.campo==='fecha_nacimiento';})"),false,'no se duplica el campo: se guarda en la identificación');
eq(R("(CAT.otra_orden||CAT.estudios).campos.length>0 && faltantes_(CAT,{identificacion:"+JSON.stringify(id)+"},'estudios').some(function(x){return x.f.campo==='fecha_nacimiento';})"),false,'en otros trámites sigue opcional');
eq(/no insistir/.test(R("CAT.primera_vez.campos.filter(function(x){return x.campo==='disponibilidad';})[0].guia")),true,'disponibilidad: si dice "cuando sea", no insiste');
console.log(ok+' ok, '+f+' fallas');
