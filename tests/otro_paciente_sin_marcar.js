const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({}),setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'2026-12-02 10:00')}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`sheet_=function(){return __h;}; prop_=function(){return '';}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
var __env=[], __resp=[], __cerro=[];
reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaLlamar_=function(){return __resp.shift();}; api_=function(p){ __env.push(p); return {ok:true,id:'w'}; }; logMsg_=function(){}; notify_=function(){};
guardarSolicitud_=function(){}; guardarPaciente_=function(){}; logError_=function(){}; txt_=function(k){return k;}; excedeMensajes_=function(){return false;};
var __cerrar=cerrarTramite_; mailSolicitud_=function(){}; encuestaProgramar_=function(){}; pruebaAviso_=function(){}; botButtons_=function(c,t,b){ __env.push({text:{body:t+' ['+b.map(function(x){return x.title;}).join('|')+']'}}); return true; };
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
// 1.9.461, caso real (anonimizado): la paciente ya identificada pidió recetas "para un familiar" y, a "¿son para la misma persona de las recetas de
// ayer, o para otra persona?", contestó "Para" y el nombre del marido. La IA no marcó otro paciente y todo siguió con la identidad de ella.
const F=(id,t,a)=>R(`otroPacienteSinMarcar_(${JSON.stringify(id)},${JSON.stringify(t)},${JSON.stringify(a||'')})`);
const turno=(resp,hist)=>{ R(`__env.length=0; __cerro.length=0; iaHistorial_=function(){return ${JSON.stringify(hist)};}; __resp.push(${JSON.stringify(resp)}); pasoIA_(C)`); return R(`__env.map(function(p){return p.text?p.text.body:(p.interactive?p.interactive.body.text:'');}).join(' || ')`); };
const ELLA={nombre_apellido:'Mujer Inventada Prueba',nro_afiliado:'333444555601',quien_escribe:'paciente'};
const PREG='¿Esos remedios son para la misma persona de las recetas que pidió ayer, o para otra persona?';
eq(F(ELLA,'Para Hombre Inventado',PREG),'pregunta','"Para" y otro nombre a la pregunta de la misma persona');
eq(F(ELLA,'Para mí',PREG),false,'para mí: la misma');
eq(F(ELLA,'Para Mujer Inventada',PREG),false,'su propio nombre: la misma');
eq(F(ELLA,'Hombre Inventado',PREG),false,'sin "para": no se adivina');
eq(F(ELLA,'Necesito recetas para un familiar',''),'pedido','escribe la paciente y pide para un familiar');
eq(F(ELLA,'Quiero un turno para mi marido',''),'pedido','para mi marido');
eq(F(ELLA,'Necesito mis recetas de siempre',''),false,'para ella');
const HIJA={nombre_apellido:'Mujer Inventada Prueba',quien_escribe:'familiar: hija'};
eq(F(HIJA,'Necesito recetas para mi mamá',''),false,'escribe la hija: mi mamá es la paciente');
eq(F({nombre_apellido:'Mujer Inventada Prueba'},'Soy su hija, Laura Inventada','¿La consulta es para usted, o escribe por otra persona como familiar o cuidador?'),false,'quien escribe no es otro paciente');
// el camino entero: la IA no lo marca, se arranca de cero (la receta de ella de ayer ya no aparece)
R(`C.c.tramite='receta'; C.c.datos=JSON.stringify({identificacion:${JSON.stringify(ELLA)}, _receta_ant:{ts:Date.now()-3600000,lista:[{droga:'Atenolol'}]}});`);
turno({respuesta:'Entendido. ¿Cómo se llama la persona que se va a atender?',tramite:'receta',datos:{},listo:false},[{role:'user',content:'Necesito recetas'},{role:'assistant',content:PREG},{role:'user',content:'Para Hombre Inventado'}]);
const dD=JSON.parse(R('C.c.datos'));
eq([!!dD._receta_ant,(dD.identificacion||{}).nombre_apellido||''],[false,''],'otro paciente: arranca de cero');
console.log('otro_paciente_sin_marcar: '+ok+' ok, '+fail+' falla(s)');
