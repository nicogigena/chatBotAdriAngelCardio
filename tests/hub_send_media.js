const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
// 1.9.517 (hub 1.9.50): el equipo manda una foto, un archivo o un audio desde el hub, como en LubriMóvil. Se sube a WhatsApp, se manda
// con la ventana de 24 h abierta y queda en Mensajes con su media_id (el hub lo muestra). Datos inventados.
ctx.Utilities.base64Decode=s=>Array.from(Buffer.from(String(s),'base64'));
ctx.Utilities.newBlob=(b,m,n)=>({bytes:b,mime:m,name:n});
ctx.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
R(`var __sub=[], __api=[], __msgs=[], __chat={wa_id:'5490000000001',estado:'bot',ultimo_in_ts:Date.now()-3600000,datos:'{}'};
 assertOwner_=function(){}; prop_=function(k){ return k==='PHONE_ID'?'123':k==='WA_TOKEN'?'tok':''; };
 UrlFetchApp={fetch:function(u,o){ __sub.push({u:u,o:o}); return {getResponseCode:function(){return 200;},getContentText:function(){return '{"id":"MEDIA9"}';}}; }};
 chatRow_=function(){ return {sh:{},row:2}; }; readChat_=function(){ return __chat; }; saveChat_=function(){}; bump_=function(){};
 api_=function(pl){ __api.push(pl); return {ok:true,id:'wamid.X'}; }; logMsg_=function(o){ __msgs.push(o); }; etapaMsg_=function(){return '';}; origenMsg_=function(){return '';};`);
const b64=s=>Buffer.from(s).toString('base64');
const env=(data,mime,nombre,texto,quien)=>R(`(function(){ __sub.length=0; __api.length=0; __msgs.length=0; return hubSendMedia('5490000000001',${JSON.stringify(b64(data))},${JSON.stringify(mime)},${JSON.stringify(nombre)},${JSON.stringify(texto)},${JSON.stringify(quien||'')}); })()`);
// 1) un PDF con texto
let r=env('%PDF-1.4 x','application/pdf','orden.pdf','*Pablo:*\n\nLe mando la orden','Nico');
eq(r.ok,true,'se manda');
eq(R('__sub[0].u'),'https://graph.facebook.com/v27.0/123/media','se sube a WhatsApp');
eq(R('JSON.stringify(__api[0])'),JSON.stringify({messaging_product:'whatsapp',to:'5490000000001',type:'document',document:{id:'MEDIA9',filename:'orden.pdf',caption:'*Pablo:*\n\nLe mando la orden'}}),'va como documento con su nombre y el pie');
eq(R('[__msgs[0].tipo,__msgs[0].media_id,__msgs[0].autor,__msgs[0].origen]'),['document','MEDIA9','equipo','quien:Nico'],'queda en Mensajes con su media_id y quién lo mandó');
eq(R('__chat.estado'),'humano','el chat queda con el equipo, como al mandar un texto');
// 2) una foto sin texto
r=env('jpgdata','image/jpeg','foto.jpg','');
eq(R('JSON.stringify(__api[0].image)'),JSON.stringify({id:'MEDIA9'}),'la foto sin texto va sin pie');
// 3) un audio grabado (ogg): sin pie aunque haya texto
r=env('oggdata','audio/ogg;codecs=opus','audio.ogg','esto no va');
eq([R('__api[0].type'),R('JSON.stringify(__api[0].audio)')],['audio',JSON.stringify({id:'MEDIA9'})],'el audio va solo');
// 4) lo que WhatsApp no acepta
r=env('x','audio/webm','a.webm',''); eq([r.ok,R('__sub.length')],[false,0],'webm no se acepta (el hub lo pasa a ogg antes)');
r=env('x','image/gif','a.gif',''); eq(r.ok,false,'gif no se acepta');
// 5) ventana de 24 h cerrada: no se manda
R(`__chat.ultimo_in_ts=Date.now()-30*3600000;`);
r=env('%PDF-1.4','application/pdf','orden.pdf','');
eq([r.ok,/24 h/.test(r.error),R('__api.length')],[false,true,0],'pasadas 24 h no se manda');
eq(/\u2014/.test(R('hubSendMedia.toString()+subirMediaWA_.toString()')),false,'sin la raya larga');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
