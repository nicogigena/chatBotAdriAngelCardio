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
// 1.9.469, examen de charlas (E15), datos inventados: pidió una cama ortopédica y recetas, y contestó en un solo mensaje "Es por una operación de cadera, por
// unos meses, me la indicó mi médico de cabecera...". La IA no anotó indicado_por y el bot preguntó "¿Quién le indicó la cama?" con botones 3 veces
// seguidas; la cama no se cerró. La red de "ya anotado" mira pregunta_campo, pero solo frena si el dato está anotado: ahora lo anota el código.
R('var __errs=[]; logError_=function(w,o,c,d){ __errs.push(o+"|"+c); };');
const ord=(texto,extra,ultBot)=>{ R(`__errs.length=0; __d={otra_orden:${JSON.stringify(Object.assign({que_necesita:'Cama ortopédica'},extra||{}))}}; __m=${JSON.stringify([{role:'assistant',content:ultBot||'¿Para qué necesita la cama?'},{role:'user',content:texto}])}; indicadoPorDeTexto_({wa_id:'1',tramite:'otra_orden'},__d,__CAT,__m);`); return [R('__d.otra_orden.indicado_por||""'), R('__errs.join(",")')]; };
const CASO='Es por una operación de cadera, por unos meses, me la indicó mi médico de cabecera y no tengo la foto ahora. Peso 70 kilos. Se entrega en Calle Inventada 742, piso 2 departamento B';
eq(ord(CASO),['Otro médico (médico de cabecera)','indicado_codigo|Otro médico (médico de cabecera)'],'el caso real: otro médico, con cuál');
eq(ord('Me lo mandó el traumatólogo después de la operación')[0],'Otro médico (traumatólogo)','una especialidad');
eq(ord('Por indicación de la Dra. Angel')[0],'La Dra. Angel','la Dra. Angel por el nombre');
eq(ord('me lo indicó la doctora')[0],'','"la doctora" sola es dudosa: no se anota');
eq(ord('Del losartán, uno por día, me lo indicó mi médico de cabecera')[0],'','una frase de un remedio no cuenta (es de la receta)');
eq(ord('me la indicó mi médico de cabecera',{indicado_por:'La Dra. Angel'})[0],'La Dra. Angel','ya anotado: no se pisa');
eq(ord('La necesito para dormir mejor')[0],'','sin decir quién: nada');
// en otro trámite sin indicado_por no hace nada (los pañales)
R(`__d={insumos:{tipo_insumo:'Pañales'}}; indicadoPorDeTexto_({wa_id:'1',tramite:'insumos'},__d,__CAT,[{role:'user',content:'me lo indicó mi médico de cabecera'}]);`);
eq(R('__d.insumos.indicado_por||""'),'','trámite sin indicado_por: nada');
// Por el turno entero (pasoIA_): la IA anota todo menos quién lo indicó y pregunta eso con botones. El código lo anota y la red de "ya anotado" frena la pregunta
R(`C.c.tramite='otra_orden'; C.c.pendientes='["receta"]'; C.c.datos=JSON.stringify({identificacion:{nombre_apellido:'Paciente Inventada',nro_afiliado:'150000000001',quien_escribe:'paciente'},otra_orden:{que_necesita:'Cama ortopédica'}}); delete C.c._datos; __env.length=0;`);
R(`iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ if(rol==='ya anotado'||rol==='dato ya cargado') return {respuesta:'Gracias. ¿Algo más que Natalia tenga que saber?',tramite:'otra_orden',datos:{},listo:false}; return __resp.shift()||{}; };`);
R(`iaHistorial_=function(){return ${JSON.stringify([{role:'user',content:'Necesito una cama ortopédica y además las recetas del losartán 50'},{role:'assistant',content:'¿Para qué la necesita?'},{role:'user',content:CASO}])};}; __resp.push({respuesta:'Gracias. ¿Quién le indicó la cama?',tramite:'otra_orden',pregunta_campo:'indicado_por',datos:{para_que:'Operación de cadera, transitorio',peso:'70 kg',domicilio_entrega:'Calle Inventada 742, piso 2 B'},listo:false}); pasoIA_(C);`);
const sal=R(`__env.map(function(p){return p.text?p.text.body:(p.interactive?p.interactive.body.text:'');}).join(' || ')`);
eq(R('datos_(C.c).otra_orden.indicado_por'),'Otro médico (médico de cabecera)','en el turno: quedó anotado');
eq(/qui[eé]n le indic/i.test(sal),false,'en el turno: no se volvió a preguntar quién lo indicó ('+sal.slice(0,80)+')');
console.log('indicado_codigo: '+ok+' ok, '+fail+' falla(s)');
