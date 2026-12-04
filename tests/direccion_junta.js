// 1.9.363: la dirección de la ficha se pregunta junto con con quién vive y otro teléfono (Nico: "un mensaje de más cuesta más que un Sonnet").
// Caso real (anonimizado): "¿Cuál es la dirección donde vive Ines?" y después "¿me indica un teléfono de contacto para Ines, si es distinto de este?", dos mensajes.
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},Utilities:{formatDate:()=>'02/12/2026'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=x=>vm.runInContext(x,ctx);
R(`sheet_=function(){return __h;}; prop_=function(){return '';}; var CAT=catalogo_();
function pon(qe,pv,extra){ var d=Object.assign({identificacion:{quien_escribe:qe,nombre_apellido:'INES EJEMPLO',nro_afiliado:'150000000000',par:'00',atendido_dra:'no'},primera_vez:pv},extra||{}); C={c:{wa_id:'1',tramite:'primera_vez',sesion_ts:1,datos:JSON.stringify(d)}}; }
function hasta(n){ var o={}; CAT.primera_vez.campos.forEach(function(f){ if(parseInt(f.tramo,10)<n) o[f.campo]=f.opciones?f.opciones.split('|')[0]:'x'; }); return o; }
var C;`);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
const pv1={sexo:'Femenino',peso:'60',altura:'1,60',estado_civil:'Viuda',escolaridad:'Primario'};
R(`pon('familiar: hija',${JSON.stringify(pv1)})`);
eq(R(`faltantes_(CAT,datos_(C.c),'primera_vez')[0].f.campo`),'direccion','falta la dirección');
eq(R(`preguntaBloque_(C.c,CAT,'Gracias. ¿Cuál es la dirección donde vive Ines? Indíqueme calle, número, y piso o departamento, o si es una casa.')`),'Gracias. pregunta_direccion_familiar'.replace('pregunta_direccion_familiar',R(`txt_('pregunta_direccion_familiar')`).replace('{persona}','Ines')),'familiar: dirección, con quién vive y teléfono en una sola pregunta');
eq(R(`preguntaBloque_(C.c,CAT,'¿Cuál es la dirección donde vive Ines?')`),'','una sola vez');
eq(R(`pideDatoCargado_('Gracias. ¿Me indica un teléfono de contacto para Ines, si es distinto de este?',datos_(C.c),CAT,C.c)`),'otro_telefono','si después la IA pide el teléfono aparte, se rehace');
// contó con quién vive junto con la dirección: el bloque "Cómo vive" no se salta, se pregunta lo que falta una vez
let pv2=R('hasta(11)'); delete pv2.convivencia; delete pv2.tipo_domicilio; delete pv2.actividades_sociales; delete pv2.usa_panales; delete pv2.internacion_domiciliaria;
pv2.convivencia='Con familia'; pv2.tipo_domicilio='En domicilio con familia';
R(`pon('paciente',${JSON.stringify(pv2)},{_dirQ:'1'})`);
eq(R(`faltantes_(CAT,datos_(C.c),'primera_vez').map(function(x){return x.f.campo;})[0]`),'actividades_sociales','queda el resto del bloque');
eq(R(`preguntaBloque_(C.c,CAT,'¿Qué actividades hace con otras personas?')`),'Cuénteme qué actividades hace con otras personas, si tiene internación domiciliaria y si usa pañales. Puede escribirme o mandarme un audio.','una sola pregunta con lo que falta');
eq(R(`faltantes_(CAT,datos_(C.c),'primera_vez').some(function(x){return x.f.campo==='actividades_sociales';})`),false,'y no se vuelve a pedir');
// camino de siempre: sin la pregunta junta, el bloque sale entero como antes
R(`pon('paciente',${JSON.stringify(Object.assign({},pv2,{convivencia:'',tipo_domicilio:''}))})`);
eq(R(`faltantes_(CAT,datos_(C.c),'primera_vez')[0].f.campo`),'convivencia','sin la pregunta junta, igual que antes');
console.log(ok+' ok, '+f+' fallas');
