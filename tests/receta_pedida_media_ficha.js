// 1.9.436 (datos inventados): pide la receta en medio de la ficha, nombrando los remedios ("ah, y necesito la receta del losartán y el enalapril").
// El pedido queda para el final de la ficha, como siempre, pero los remedios se perdían: al terminar, el bot le pedía que los mandara de nuevo.
// Ahora quedan guardados (_receta_pedida), igual que cuando la receta pasa a la ficha (1.9.422), y la lista arranca con "Anoté: ...".
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^﻿/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const props={};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,__props:props,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({}),setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'2026-12-04 10:00')}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx); vm.runInContext("recetaDemoraTxt_=function(){return '';};",ctx); // 1.9.487: la demora se prueba en receta_demora.js
vm.runInContext(`sheet_=function(){return __h;}; prop_=function(k){return __props[k]||'';}; var __CAT=catalogo_(); catalogo_=function(){return __CAT;};
var __env=[], __resp=[], __sis=[];
reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaLlamar_=function(w,m,sis){ __sis.push(JSON.stringify(sis)); return __resp.shift(); }; api_=function(p){ __env.push(p.text?p.text.body:(p.interactive?p.interactive.body.text:'')); return {ok:true,id:'w'}; }; logMsg_=function(){}; notify_=function(){};
guardarSolicitud_=function(){}; guardarPaciente_=function(){}; logError_=function(){}; excedeMensajes_=function(){return false;};
fichaPendiente_=function(){return {pre:{},planilla:false};}; fichaVincular_=function(){return '';}; fichaSync_=function(){return null;}; preguntaVerif_=function(){return '';};
var ID={quien_escribe:'paciente',nombre_apellido:'Paciente De Prueba',nro_afiliado:'150000000000',par:'00'};
var C; function nuevo(tram, extra){ __env.length=0; __sis.length=0; var d=Object.assign({identificacion:ID}, extra||{}); C={c:{wa_id:'5491100000005',estado:'bot',consentimiento:'si',tramite:tram,datos:JSON.stringify(d),pendientes:'',ia_turnos:1,sesion_ts:7}}; }`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};
const turno=(resps,hist)=>{ ctx.__hist=hist; ctx.__rs=resps; R(`iaHistorial_=function(){return __hist;}; __env.length=0; __resp.length=0; __rs.forEach(function(x){__resp.push(x);}); pasoIA_(C); previoSuelto_(C);`); return R('__env.slice()'); };
// La lectura de los remedios (rol receta_*) contesta aparte de los turnos de la charla, que salen de la cola en orden
R("var __rem=null, __roles=[]; var __iaCola=iaLlamar_; iaLlamar_=function(w,m,sis,t,ms,rol){ __roles.push(String(rol||'')); if(/^receta/.test(String(rol||''))) return __rem||{items:[]}; return __iaCola(w,m,sis,t,ms,rol); };");
const REM=x=>{ ctx.__x=x; R('__rem=__x; __roles.length=0;'); };
const IA_REM={items:[{droga:'Losartán',mg:'50 mg'},{droga:'Enalapril',mg:'10 mg'}]};
const FICHA={peso:'70'};

// 1) a media ficha (hecha por una orden de estudios) pide también la receta y nombra dos remedios
R("nuevo('ficha_clinica', {ficha_clinica:"+JSON.stringify(FICHA)+", _espera:'estudios', _ficha_aviso:'7'})");
REM(IA_REM);
let e=turno([{respuesta:'Anotado, las recetas las vemos al terminar la ficha. ¿Cuánto mide?',listo:false,derivar:false,tramite:'receta',datos:{}}, {respuesta:'Anotado, las recetas las vemos al terminar la ficha. ¿Cuánto mide?',listo:false,derivar:false,tramite:'receta',datos:{}},
 {respuesta:'Queda anotado, lo vemos apenas terminemos la ficha. ¿Cuánto mide?',listo:false,derivar:false,tramite:'ficha_clinica',datos:{}}],
 [{role:'user',content:'70 kilos'},{role:'assistant',content:'¿Cuánto mide?'},{role:'user',content:'Ah, y necesito la receta del losartan 50 y el enalapril 10'}]);
eq(R('C.c.tramite'),'ficha_clinica','la ficha sigue');
eq([R('datos_(C.c)._espera'),R('C.c.pendientes')],['estudios','["receta"]'],'la receta queda en la cola, al final');
eq(R('(datos_(C.c)._receta_pedida||{items:[]}).items.map(function(x){return x.droga;})'),['Losartán','Enalapril'],'los remedios que nombró quedan guardados');
eq(e.length,1,'un solo mensaje, como antes: no suma ninguno');
// al arrancar la receta: "Anoté: ..." en vez de pedirle que mande todo
R("C.c.tramite='receta'; var dd=datos_(C.c); dd.receta={primera_consulta:'No'}; C.c.datos=JSON.stringify(dd); delete C.c._datos; __env.length=0; __resp.length=0; recetaChatInicio_(C,'','');");
const ini=R('__env.slice()');
eq([ini.length,ini[0].split('\n')[0]],[1,'Anoté: Losartán 50 mg, Enalapril 10 mg.'],'la lista arranca con lo que nombró, en vez de pedirle todo de nuevo');
eq(R('datos_(C.c)._receta_pedida')===undefined,true,'ya en la lista, lo guardado se borra');

// 2) ya había pedido la receta con un remedio (la ficha es por la receta) y a media ficha nombra otro: se suman, sin repetir
R("nuevo('ficha_clinica', {ficha_clinica:"+JSON.stringify(FICHA)+", _espera:'estudios', _ficha_aviso:'7', _receta_pedida:{ts:Date.now(), items:[{droga:'Losartán',mg:'50 mg'}]}})");
REM({items:[{droga:'Losartán',mg:'50 mg'},{droga:'Atorvastatina',mg:'20 mg'}]});
turno([{respuesta:'Anotado. ¿Cuánto mide?',listo:false,derivar:false,tramite:'receta',datos:{}}, {respuesta:'Anotado. ¿Cuánto mide?',listo:false,derivar:false,tramite:'receta',datos:{}},
 {respuesta:'Queda anotado. ¿Cuánto mide?',listo:false,derivar:false,tramite:'ficha_clinica',datos:{}}],[{role:'user',content:'También la receta de losartan 50 y atorvastatina 20'}]);
eq(R('datos_(C.c)._receta_pedida.items.map(function(x){return x.droga;})'),['Losartán','Atorvastatina'],'se suman a los que ya había, sin repetir');

// 3) pide la receta a media ficha sin nombrar ninguno: no se guarda nada y todo sigue como antes
R("nuevo('ficha_clinica', {ficha_clinica:"+JSON.stringify(FICHA)+", _espera:'estudios', _ficha_aviso:'7'})");
REM({items:[{droga:'Recetas'}]});
turno([{respuesta:'Anotado. ¿Cuánto mide?',listo:false,derivar:false,tramite:'receta',datos:{}}, {respuesta:'Anotado. ¿Cuánto mide?',listo:false,derivar:false,tramite:'receta',datos:{}},
 {respuesta:'Queda anotado. ¿Cuánto mide?',listo:false,derivar:false,tramite:'ficha_clinica',datos:{}}],[{role:'user',content:'También necesito recetas'}]);
eq([R('datos_(C.c)._receta_pedida')===undefined,R('C.c.pendientes')],[true,'["receta"]'],'sin remedios nombrados: nada guardado, la receta queda en la cola');

// 4) pide otra cosa a media ficha (una derivación): no se lee ningún remedio
R("nuevo('ficha_clinica', {ficha_clinica:"+JSON.stringify(FICHA)+", _espera:'estudios', _ficha_aviso:'7'})");
REM(IA_REM);
turno([{respuesta:'Anotado. ¿Cuánto mide?',listo:false,derivar:false,tramite:'derivacion_especialista',datos:{}}, {respuesta:'Anotado. ¿Cuánto mide?',listo:false,derivar:false,tramite:'derivacion_especialista',datos:{}},
 {respuesta:'Queda anotado. ¿Cuánto mide?',listo:false,derivar:false,tramite:'ficha_clinica',datos:{}}],[{role:'user',content:'También necesito ver al oculista por el enalapril'}]);
eq([R('datos_(C.c)._receta_pedida')===undefined,R('__roles.filter(function(x){return /^receta/.test(x);}).length')],[true,0],'otro pedido: no se lee ni se guarda nada de recetas');

console.log('receta_pedida_media_ficha: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
