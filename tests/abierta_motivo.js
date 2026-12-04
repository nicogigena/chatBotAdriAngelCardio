// 1.9.393: el rol "abierta" lleva el motivo (abierta_varios, abierta_larga, abierta_lista, abierta_tarde, abierta_repregunta, abierta_corta),
// para ver en Metricas_rol qué criterio de IA_ABIERTAS = dificiles manda más turnos a Sonnet (el 2 de diciembre, "abierta" fue el 69% del gasto de IA
// aun con dificiles) y para elegir el modelo de cada motivo desde Config (MODELO_ABIERTA_<MOTIVO>). Los bloques de la ficha se miran antes.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else { fail++; console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b)); } };
const props={IA_ABIERTAS:'dificiles',IA_CAMBIO:'off'};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,getProperties:()=>props,setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})}, Utilities:{formatDate:()=>'2026-12-04'}};
vm.createContext(ctx);
['Code.gs','Metricas.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
const R=s=>vm.runInContext(s,ctx);
R(`gastoMes_=function(){return 0;}; topeMes_=function(){return 40;}; configHoja_=function(){return {};}; pedidoSinCamino_=function(){return {};};`);
const Q='¿Cuál es su estado civil?';
const rol=(u,q,tram)=>R(`(function(){ var c={wa_id:'1',tramite:${JSON.stringify(tram||'control')},datos:'{}',ia_turnos:1}; var m=iaModeloTurno_(c,{control:{campos:[]}},[{role:'assistant',content:${JSON.stringify(q||Q)}},{role:'user',content:${JSON.stringify(u)}}]); return c._rolModelo+'|'+(/sonnet/.test(m.id)?'sonnet':'haiku'); })()`);
eq(rol('viuda'),'|haiku','corta con dificiles: Haiku, sin rol');
eq(rol('Sí, me vacuné en marzo'),'abierta_lista|sonnet','una coma y 4 palabras: lista');
eq(rol('Tengo presión alta desde hace muchos años ya'),'abierta_larga|sonnet','8 palabras: larga');
eq(rol('viuda\nhace dos años'),'abierta_varios|sonnet','varios mensajes seguidos');
eq(rol('[escrito antes de leer tu último mensaje: probablemente sigue respondiendo lo que preguntaste antes] presencial'),'abierta_tarde|sonnet','escrito antes de leer');
eq(rol('soltera','Disculpe, no entendí. ¿Cuál es su estado civil?'),'abierta_repregunta|sonnet','después de un "no entendí"');
props.IA_ABIERTAS='siempre'; eq(rol('viuda'),'abierta_corta|sonnet','con siempre: la corta también, con su nombre'); props.IA_ABIERTAS='dificiles';
// El modelo de cada motivo desde Config
props.MODELO_ABIERTA_VARIOS='haiku';
eq(R("modeloPara_('abierta_varios', IA_MODELOS.sonnet).id"),R('IA_MODELOS.haiku.id'),'MODELO_ABIERTA_VARIOS = haiku');
eq(R("modeloPara_('abierta_larga', IA_MODELOS.sonnet).id"),R('IA_MODELOS.sonnet.id'),'los otros motivos siguen en Sonnet');
props.MODELO_ABIERTA='haiku'; delete props.MODELO_ABIERTA_VARIOS;
eq(R("modeloPara_('abierta_lista', IA_MODELOS.sonnet).id"),R('IA_MODELOS.haiku.id'),'MODELO_ABIERTA vale para todos los motivos');
props.MODELO_ABIERTA_LISTA='sonnet';
eq(R("modeloPara_('abierta_lista', IA_MODELOS.sonnet).id"),R('IA_MODELOS.sonnet.id'),'el del motivo le gana al general');
delete props.MODELO_ABIERTA; delete props.MODELO_ABIERTA_LISTA;
// Métricas: cada motivo es un turno, no un ajuste
eq([R("metEsTurno_('abierta_varios')"),R("metEsTurno_('abierta')"),R("metEsTurno_('ya anotado')")],[true,true,false],'abierta_* cuenta como turno');
console.log(ok+' ok, '+fail+' fallas');
