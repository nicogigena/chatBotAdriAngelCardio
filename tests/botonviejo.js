const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f);rows.push(r);r=[];f='';}else if(ch!='\r')f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const store={};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>{store[k]=v},remove:k=>{delete store[k]}})},
 Utilities:{formatDate:()=>'2026-11-20 15:30'}};
vm.createContext(ctx); vm.runInContext(code,ctx);
let ok=0,fa=0; const t=(n,c)=>{console.log(n,c?'ok':'FALLA');c?ok++:fa++;};
const b=(btn)=>vm.runInContext(`botonViejo_('549',${JSON.stringify(btn)})`,ctx);
t('1) sin registro de la última pregunta: se trata como siempre', b('op:caida_ultimo_anio:0')===false);
store['opc_549']=JSON.stringify({campo:'baston_andador',n:2,uts:1});
t('2) toque de la pregunta vigente: vale', b('op:baston_andador:0')===false);
t('3) toque de la pregunta anterior: se ignora', b('op:caida_ultimo_anio:0')===true);
t('4) no es un botón de opciones (consentimiento): no se toca', b('acepto')===false && b('')===false);
store['opc_549']=JSON.stringify({campo:'',n:0,uts:1});
t('5) después de una pregunta sin botones, cualquier botón viejo se ignora', b('op:baston_andador:1')===true);
let store2;
// pasoIA_: una pregunta sin botones marca que los botones anteriores ya no valen; una con botones registra su campo
const cat={}; parseCSV(fs.readFileSync(require('path').join(__dirname, '..', 'config', 'tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const [t,dest,tramo,campo,guia,opc,obl,act]=r;if(!t||!campo||campo[0]=='['||act=='no')return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
store2={};
const ctx2={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__cat:cat,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:k=>store2[k]||null,put:(k,v)=>{store2[k]=v},remove:k=>{delete store2[k]}})},
 Utilities:{formatDate:()=>'2026-11-20 15:30'}};
vm.createContext(ctx2); vm.runInContext(code,ctx2);
vm.runInContext(`var __resp=[];
catalogo_=function(){return __cat;}; reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaHistorial_=function(){return [{role:'user',content:'hola'}];}; iaLlamar_=function(){return __resp.shift();};
api_=function(p){return {ok:true,id:'w'};}; logMsg_=function(){}; notify_=function(){}; guardarSolicitud_=function(){}; guardarPaciente_=function(){};
botText_=function(c,t){return true;}; txt_=function(k){return k;}; excedeMensajes_=function(){return false;};
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};`,ctx2);
vm.runInContext(`__resp.push({respuesta:'¿Usa bastón o andador?',listo:false,derivar:false,pregunta_campo:'baston_andador'}); pasoIA_(C)`,ctx2);
t('6) pregunta con botones: registra su campo', JSON.parse(store2['opc_549']).campo==='baston_andador');
vm.runInContext(`__resp.push({respuesta:'¿Cuánto pesa?',listo:false,derivar:false,pregunta_campo:'peso'}); pasoIA_(C)`,ctx2);
t('7) pregunta de texto: ya no vale ningún botón anterior', JSON.parse(store2['opc_549']).campo==='');
console.log(`${ok} ok, ${fa} fallas (total)`);
