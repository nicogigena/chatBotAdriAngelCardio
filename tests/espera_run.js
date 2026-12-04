const fs=require('fs'),vm=require('vm');
const store={}; let props={};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,Error,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),JSON.stringify(b));} };
ctx.__p=null; const sv=(p,ub)=>{ctx.__p=p; ctx.__u=ub||''; return vm.runInContext('seVieneMas_(__p,__u)',ctx);};
// seVieneMas_
eq(sv({tipo:'interactive',texto:'Tomo',btn:'op:medicacion:1'}),true,'tocó Tomo');
eq(sv({tipo:'interactive',texto:'No tomo',btn:'op:medicacion:0'}),false,'tocó No tomo');
eq(sv({tipo:'interactive',texto:'Si',btn:'op:puede_compras:0'}),false,'autonomía Sí: no espera');
eq(sv({tipo:'interactive',texto:'Secundario',btn:'op:escolaridad:1'}),false,'escolaridad');
eq(sv({tipo:'text',texto:'Si'},'¿Tuvo alguna operación?'),true,'sí a pregunta abierta');
eq(sv({tipo:'text',texto:'Si'},'¿Fuma o fumó alguna vez? [Nunca | Ex fumador | Fumador]'),false,'sí a pregunta con botones');
eq(sv({tipo:'text',texto:'tomo enalapril y'}),true,'cortado');
eq(sv({tipo:'text',texto:'Un momento que busco la credencial'}),true,'un momento');
eq(sv({tipo:'text',texto:'No tuve ninguna enfermedad'},'¿Tuvo alguna enfermedad?'),false,'respuesta completa');
eq(sv({tipo:'text',texto:'Varias'},'¿Tuvo alguna operación?'),true,'varias');
// respuestaAbierta_ + iaModeloTurno_
ctx.__m=null; const ab=m=>{ctx.__m=m; return vm.runInContext('respuestaAbierta_(__m)',ctx);};
eq(ab([{role:'assistant',content:'Gracias. ¿Tuvo alguna enfermedad, como presión alta, diabetes, colesterol o problemas del corazón?'},{role:'user',content:'No, nada'}]),{dificil:false,motivo:'corta'},'abierta simple (1.9.393: con el motivo)');
eq(ab([{role:'assistant',content:'¿Toma algún medicamento todos los días? [No tomo | Tomo]'},{role:'user',content:'Tomo'}]),null,'con botones: no');
eq(ab([{role:'assistant',content:'¿Tuvo alguna enfermedad?'},{role:'user',content:'Noster D, Colmibe 20/10'}]).dificil,true,'lista con números: difícil');
vm.runInContext(`gastoMes_=function(){return __g;}; faltantes_=function(){return [];}; pedidoSinCamino_=function(){return {};};`,ctx);
const C={c:{wa_id:'1',tramite:'ficha_clinica',ia_turnos:3,datos:'{}'}};ctx.__C=C;
const mod=(m,g)=>{ctx.__m=m; ctx.__g=g||0; return vm.runInContext('iaModeloTurno_(__C.c,{ficha_clinica:{campos:[]}},__m).id',ctx);};
const M1=[{role:'assistant',content:'¿Tuvo alguna enfermedad?'},{role:'user',content:'No, nada'}];
eq(mod(M1),'claude-sonnet-5-5','abierta: sonnet');
eq(mod([{role:'assistant',content:'¿Fuma? [Nunca | Ex fumador | Fumador]'},{role:'user',content:'Nunca'}]),'claude-haiku-5-5','botones: haiku');
eq(mod(M1,35),'claude-haiku-5-5','gasto arriba del 75%: haiku');
props.IA_ABIERTAS='dificiles'; eq(mod(M1),'claude-haiku-5-5','dificiles: simple con haiku');
eq(mod([{role:'assistant',content:'¿Tuvo alguna enfermedad?'},{role:'user',content:'Presion alta y diabetes desde hace años'}]),'claude-sonnet-5-5','dificiles: larga con sonnet');
props.IA_ABIERTAS='off'; eq(mod(M1),'claude-haiku-5-5','off');
props={};
// detalleTardio_
ctx.__m=[{role:'assistant',content:'Gracias por el número. ¿Toma algún medicamento todos los días? [No tomo | Tomo]'},{role:'user',content:'Tomo'},{role:'assistant',content:'Gracias. ¿Tuvo alguna enfermedad, como presión alta?'},{role:'user',content:'Noster D, Colmibe 20/10'}];
const dt=vm.runInContext('detalleTardio_(__m)',ctx); eq(/antes contestó "Tomo"/.test(dt)&&/sin decir que no entendiste/.test(dt),true,'pista detalle tardío');
ctx.__m=[{role:'assistant',content:'¿Fuma? [Nunca | Ex fumador | Fumador]'},{role:'user',content:'Nunca'},{role:'assistant',content:'¿Toma alcohol?'},{role:'user',content:'No'}];
eq(vm.runInContext('detalleTardio_(__m)',ctx),'','sin pista si no hubo sí');
console.log(ok+' ok, '+f+' fallas');
