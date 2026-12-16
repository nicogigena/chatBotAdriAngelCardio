const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},Utilities:{formatDate:()=>'02/12/2026'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=x=>vm.runInContext(x,ctx);
R(`sheet_=function(){return __h;}; prop_=function(){return '';}; var CAT=catalogo_();
var C={c:{wa_id:'1',tramite:'ficha_clinica',datos:JSON.stringify({identificacion:{quien_escribe:'paciente'},ficha_clinica:{}})}};
function llenar(hasta){ var d=datos_(C.c); CAT.ficha_clinica.campos.forEach(function(x){ if(x.obl && parseInt(x.tramo,10)<=hasta) d.ficha_clinica[x.campo]=x.opciones?x.opciones.split('|')[0]:'x'; }); C.c.datos=JSON.stringify(d); delete C.c._datos; }`);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
// 1.9.514 (A47, casos reales del 10/12 y 16/12): "Listo con salud y antecedentes, vamos por la mitad. Último tema: alimentación y hábitos" se
// contradecía. Con un solo tema por delante va "Falta un último tema". Y si la pregunta del mensaje es de vacunas (un tema anterior, no obligatorio),
// el aviso todavía no sale: va con la primera pregunta del tema nuevo.
R(`function llenarSalvo(desde,hasta){ var d=datos_(C.c); CAT.ficha_clinica.campos.forEach(function(x){ var n=parseInt(x.tramo,10); if(x.obl && !(n>=desde && n<=hasta)) d.ficha_clinica[x.campo]=x.opciones?x.opciones.split('|')[0]:'x'; }); C.c.datos=JSON.stringify(d); delete C.c._datos; }`);
const av=(campo,tx)=>R(`avanceFicha_(C.c,CAT,${JSON.stringify(campo||'')},${JSON.stringify(tx||'')})`);
eq(R(`CAT.ficha_clinica.campos.some(function(x){return x.campo==='vac_antigripal';})`),true,'la ficha tiene las vacunas');
eq(av(),'','al empezar, nada'); R('llenar(2)'); eq(av(),'Listo con los datos básicos. Quedan 3 temas: salud y antecedentes, alimentación y hábitos y el día a día.','datos básicos, como antes');
R('llenarSalvo(7,8)');
eq(av('vac_antigripal','¿Qué vacunas tiene? Antigripal, neumococo, COVID…'),'','con la pregunta de vacunas pendiente todavía no se dice "Listo con salud y antecedentes"');
eq(av('','¿Me indica qué vacunas tiene?'),'','tampoco si la pregunta habla de vacunas sin campo');
const a=av('alim_legumbres','¿Cada cuánto come legumbres?');
eq(a,'Listo con salud y antecedentes. Falta un último tema: alimentación y hábitos. Si necesita cortar, seguimos cuando me escriba.','con la primera pregunta de alimentación: un solo aviso, sin "vamos por la mitad"');
eq(/mitad/.test(a) && /[UuÚú]ltimo tema/.test(a),false,'nunca "mitad" y "último tema" juntos');
eq(/\u2014/.test(R('avanceFicha_.toString()')),false,'sin la raya larga');
console.log(ok+' ok, '+f+' mal'); if(f) process.exitCode=1;
