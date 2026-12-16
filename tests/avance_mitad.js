// 1.9.361: "Vamos por la mitad" va al terminar salud y antecedentes, junto con el aviso de cambio de tema (Nico: "acá, no más adelante").
// Antes iba por cantidad de preguntas y salía en el medio de alimentación, en un mensaje aparte.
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
const av=()=>R('avanceFicha_(C.c,CAT)');
eq(av(),'','al empezar, nada');
R('llenar(2)'); eq(av(),'Listo con los datos básicos. Quedan 3 temas: salud y antecedentes, alimentación y hábitos y el día a día.','datos básicos: sin la mitad');
R('llenar(6)'); eq(av(),'Listo con salud y antecedentes, vamos por la mitad. Quedan 2 temas: alimentación y hábitos y el día a día. Si necesita cortar, seguimos cuando me escriba.','salud y antecedentes: acá va la mitad, en el mismo mensaje');
R('llenar(7)'); eq(av(),'','en el medio de alimentación, nada');
R('llenar(8)'); eq(av(),'Listo con alimentación y hábitos. Falta un último tema: el día a día.','la mitad se avisa una sola vez');
// una ficha que ya arranca en alimentación (datos de antes): no se avisa la mitad
R(`C.c.datos=JSON.stringify({identificacion:{quien_escribe:'paciente'},ficha_clinica:{}}); delete C.c._datos; llenar(6);`);
eq(av(),'','arranca pasada la mitad: nada');
R('llenar(8)'); eq(av(),'Listo con alimentación y hábitos. Falta un último tema: el día a día.','y después, sin la mitad');
console.log(ok+' ok, '+f+' fallas');
