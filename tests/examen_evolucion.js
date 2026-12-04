// 1.9.388: el examen de la evolución (ExamenEvolucion.gs) arma sus escenarios y los corrige sin romperse (con la IA simulada)
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else { fail++; console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b)); } };
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const cat={}; parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const [t,dest,tramo,campo,guia,opc,obl,act]=r;if(!t||!campo||campo[0]=='['||act=='no')return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__cat:cat,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})}, Utilities:{formatDate:()=>'2026-12-04'}};
vm.createContext(ctx);
['Code.gs','ExamenModelos.gs','ExamenEvolucion.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
const R=s=>vm.runInContext(s,ctx);
R(`catalogo_=function(){return __cat;}; reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; logError_=function(){}; var __mods=[];
 iaLlamar_=function(w,m,sis,t,ms,rol){ __mods.push(modeloPara_(rol,m).id); IA_USD+=0.001; return {}; }; gastoMes_=function(){return 0;}; topeMes_=function(){return 10;};`);
const n=R('exEvoEscenarios_().length'); eq(n>=31,true,'escenarios: recetas (20), sexo (6) y charla (6)');
const res=JSON.parse(R(`JSON.stringify(exEvoEscenarios_().map(function(e){ var out={n:e.n}; EX_MODELO_FORZADO=IA_MODELOS.haiku; try{ var s=e.run({wa_id:'examen'}); out.f=e.chk(s||{}); }catch(x){ out.err=String(x); } EX_MODELO_FORZADO=null; try{ out.prod=e.prod(); }catch(x){ out.perr=String(x); } return out; }))`));
eq(res.filter(x=>x.err||x.perr).map(x=>x.n+': '+(x.err||x.perr)),[],'ningún escenario rompe al correr ni al ver el modelo de producción');
eq(res.every(x=>Array.isArray(x.f)),true,'cada corrección devuelve la lista de fallas');
eq(R('__mods.every(function(m){return /haiku/.test(m);})'),true,'todo con Haiku');
eq(res.find(x=>x.n==='SX5').f,[],'ambiguo sin respuesta de la IA: queda desconocido (aprueba)');
eq(res.find(x=>x.n==='CH3').f.length,1,'sin respuesta de la IA, el dolor de pecho falla (el examen corrige de verdad)');
console.log(ok+' ok, '+fail+' fallas');
