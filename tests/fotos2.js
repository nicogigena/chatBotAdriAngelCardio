const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='GEMINI_KEY'?'x':null})},
 Utilities:{formatDate:()=>'2026-11-20 15:30'}};
vm.createContext(ctx); vm.runInContext(code,ctx);
vm.runInContext(`var __s=[], __ia=0, __tipo='otra', __ocr='', __leyo=0;
registrarGemini_=function(){}; guardarAdjunto_=function(){}; notify_=function(){}; logMsg_=function(){}; excedeMensajes_=function(){return false;};
actualizarTextoMsg_=function(){}; iaActiva_=function(){return true;}; pasoIA_=function(){__ia++;};
clasificarFoto_=function(){return __tipo;}; leerAfiliadoFoto_=function(){__leyo++;return __ocr;}; botText_=function(c,t){__s.push(t);return true;}; txt_=function(k){return k;};
validarAfiliado_=function(id){id.verif_afiliado='FUERA_PADRON';return 'ok';}; guardarPaciente_=function(){};
var C, P;
function nuevo(id){ C={c:{wa_id:'549',estado:'bot',consentimiento:'si',datos:JSON.stringify({identificacion:id}),ultimo_ts:Date.now(),sesion_ts:1},pendientes:[],mid:'m1'}; __s=[];__ia=0;__leyo=0; }
function foto(){ onInbound_(C,{timestamp:'1',id:'m1'},{tipo:'image',texto:'',btn:'',media_id:'x'}); }`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fa=0; const t=(n,c)=>{console.log(n,c?'ok':'FALLA');c?ok++:fa++;};
R(`nuevo({nro_afiliado:'152621871122',verif_afiliado:'OK'}); __tipo='otra'; foto();`);
t('1) foto común con pendientes: no contesta ya, queda para el final', R('__ia')===0 && R('C.pendientes.length')===1);
R(`nuevo({nro_afiliado:'152621871122',verif_afiliado:'OK'}); __tipo='otra'; C.pendientes=null; foto();`);
t('2) sin cola de espera: contesta en el momento (como antes)', R('__ia')===1);
R(`nuevo({nro_afiliado:'152621871122',verif_afiliado:'FUERA_PADRON',verif_preguntado:'si'}); __tipo='credencial'; __ocr='15262187112800'; foto();`);
t('3) número en duda + otra credencial: la lee y lo corrige', R('__leyo')===1 && R('C.c.datos').indexOf('15262187112800')>=0);
R(`nuevo({nro_afiliado:'152621871122',verif_afiliado:'OK'}); __tipo='credencial'; __ocr='15262187112800'; foto();`);
t('4) número ya verificado: otra credencial no lo pisa', R('__leyo')===0 && R('C.c.datos').indexOf('15262187112800')<0);
R(`nuevo({nro_afiliado:'no lo tiene a mano (pendiente)'}); __tipo='credencial'; __ocr='15262187112200'; foto();`);
t('5) "no lo tiene a mano" + manda la foto después: la lee', R('__leyo')===1 && R('C.c.datos').indexOf('15262187112200')>=0);
R(`nuevo({nro_afiliado:'152621871122',verif_afiliado:'FUERA_PADRON',verif_preguntado:'si'}); __tipo='otra'; foto();`);
t('6) número en duda + foto de un perro: no lee nada', R('__leyo')===0);
console.log(`${ok} ok, ${fa} fallas`);
