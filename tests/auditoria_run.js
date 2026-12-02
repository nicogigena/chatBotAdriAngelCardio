// Arreglos de la auditoría (1.9.296): permiso antes de Gemini, urgencias/baja/borrado con el equipo, sin phone_number_id, "procesado" al final
const fs=require('fs'),vm=require('vm');
const store={}, props={PHONE_ID:'111'};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},Utilities:{formatDate:()=>'2026-12-01 01:30'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
const R=c=>vm.runInContext(c,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
R(`var __s=[], __n=[], __err=[], __proc=0; botText_=function(x,t){__s.push(t);return true;}; notify_=function(x,a){__n.push(a);}; logError_=function(w,o,c){__err.push(o+'|'+c);}; logMsg_=function(){}; alerta_=function(){};
 txt_=function(k){return TXT[k]||k;}; excedeMensajes_=function(){return false;};
 var __chat={wa_id:'549',estado:'humano',consentimiento:'',datos:''}; chatRow_=function(){return {sh:{},row:2};}; readChat_=function(){return __chat;};`);
// 1.4 consentimiento antes de Gemini
eq(R("consOk_('549')"),false,'sin permiso: no');
R("__chat.consentimiento='2026-11-30';"); eq([R("consOk_('549')"),R("!!CacheService.getScriptCache().get('consok_549')")],[true,true],'con permiso: sí (y queda en caché)');
// 2.1 urgencias con el equipo
R("var C={c:{wa_id:'549',estado:'humano',consentimiento:'si',datos:'',ultimo_ts:Date.now()}};");
R("onInbound_(C,{id:'a1',timestamp:String(Math.floor(Date.now()/1000))},{tipo:'text',texto:'me duele mucho el pecho y no puedo respirar',btn:''})");
eq([R("__s.some(function(t){return /138|guardia/i.test(t);})"), R("__n.indexOf('Posible urgencia')>=0")],[true,true],'urgencia con el chat en el equipo: aviso y mail');
// 2.2 baja con el equipo
R("__s=[]; __n=[]; C.c.urgencia_ts=''; onInbound_(C,{id:'a2',timestamp:String(Math.floor(Date.now()/1000))},{tipo:'text',texto:'baja',btn:''})");
eq([R("C.c.baja"), R("__s.length"), R("__n.indexOf('Pidió la baja')>=0")],['si',1,true],'baja con el chat en el equipo');
R("__s=[]; __n=[]; onInbound_(C,{id:'a3',timestamp:String(Math.floor(Date.now()/1000))},{tipo:'text',texto:'quiero que borren mis datos',btn:''})");
eq([R("__s.length"), R("__n.indexOf('Pedido de borrado de datos')>=0")],[1,true],'borrado con el chat en el equipo');
R("__s=[]; onInbound_(C,{id:'a4',timestamp:String(Math.floor(Date.now()/1000))},{tipo:'text',texto:'hola, gracias',btn:''})");
eq(R("__s.length"),0,'otra cosa con el equipo: el bot no contesta');
// 1.3 sin phone_number_id no se procesa; 1.1 "procesado" al final
R(`upsertChat_=function(){ return {c:{wa_id:'549',estado:'bot',consentimiento:'si',datos:''}}; }; saveChat_=function(){}; onInbound_=function(){ __proc++; }; botonViejo_=function(){return false;};`);
const body=(pid)=>JSON.stringify({entry:[{changes:[{value:Object.assign({messages:[{id:'w1',from:'549',type:'text',text:{body:'hola'}}]}, pid?{metadata:{phone_number_id:pid}}:{})}]}]});
R(`procesar_(${body('')})`); eq([R('__proc'), R("__err.filter(function(e){return /^webhook/.test(e);}).length")],[0,1],'sin phone_number_id: se descarta y queda en Errores');
R(`procesar_(${body('111')})`); eq([R('__proc'), R("!!CacheService.getScriptCache().get('mw1')")],[1,true],'con el número correcto: se procesa y recién ahí queda marcado');
R(`onInbound_=function(){ throw new Error('se cortó'); }; procesar_(${JSON.stringify(JSON.stringify({entry:[{changes:[{value:{metadata:{phone_number_id:'111'},messages:[{id:'w2',from:'549',type:'text',text:{body:'x'}}]}}]}]})).slice(1,-1).replace(/\\"/g,'"')})`);
eq(R("!!CacheService.getScriptCache().get('mw2')"),true,'con error avisado: queda marcado (no se reprocesa)');
console.log(ok+' ok, '+f+' fallas');
