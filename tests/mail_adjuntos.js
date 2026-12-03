// 1.9.372: el mail de recetas a Natalia salió sin adjuntos: la foto llegó antes de que arrancara la receta (la arrancó el equipo desde el hub)
// y solo iban las fotos que la receta tenía anotadas. Ahora van todas las fotos y PDF que mandó al chat desde que empezó la gestión o desde el principio del día.
const fs=require('fs'),vm=require('vm');
const H=3600000, AHORA=Date.UTC(2026,11,3,18,0,0); // 15:00 en Buenos Aires
const filas=[['ts','wa_id','dir','autor','tipo','texto','msg_id','estado','media_id']];
const W='5491100000008';
const add=(ts,wa,dir,tipo,texto,media)=>filas.push([ts,wa,dir,'',tipo,texto,'x','',media]);
add(AHORA-30*H,W,'in','image','','AYER');           // ayer: no
add(AHORA-5*H,W,'in','image','','FOTO_CAJA');        // hoy a la mañana, antes de la receta
add(AHORA-4*H,W,'in','document','historia clinica.pdf','PDF1');
add(AHORA-4*H,W,'in','audio','','AUDIO');            // audio: no
add(AHORA-3*H,'5491100000009','in','image','','OTRO'); // otro paciente: no
add(AHORA-2*H,W,'out','image','','SALIENTE');        // lo que mandó el equipo: no
add(AHORA-1*H,W,'in','image','','FOTO_RECETA');      // ya está en la receta: una sola vez
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
const ctx={console:{log(){},error(){}},JSON,Math,Number,String,Object,Array,isNaN,RegExp,__h:hoja,
 Date:class extends Date{constructor(...a){a.length?super(...a):super(AHORA);} static now(){return AHORA;}},
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>{const b=new Date(d.getTime()-3*H);const p=x=>String(x).padStart(2,'0');return f==='H:m:s'?b.getUTCHours()+':'+b.getUTCMinutes()+':'+b.getUTCSeconds():p(b.getUTCDate())+'-'+p(b.getUTCMonth()+1)+' '+p(b.getUTCHours())+'.'+p(b.getUTCMinutes());}}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`sheet_=function(){return __h;};`,ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,'got',JSON.stringify(a),'exp',JSON.stringify(b));} };
const R=s=>vm.runInContext(s,ctx);
eq(R(`adjuntosMail_({wa_id:'${W}',sesion_ts:${AHORA-2*H}},{adjuntos:[{m:'FOTO_RECETA',n:'Losartan'}]})`),
 [{m:'FOTO_RECETA',n:'Losartan'},{m:'FOTO_CAJA',n:'Foto del chat 03-12 10.00'},{m:'PDF1',n:'historia clinica (03-12 11.00)'}],
 'la receta arrancó a las 13: igual van las del día (foto de la mañana y el PDF), sin repetir la de la receta');
eq(R(`adjuntosMail_({wa_id:'${W}',sesion_ts:${AHORA-31*H}},null)`).map(x=>x.m),['AYER','FOTO_CAJA','PDF1','FOTO_RECETA'],'la gestión empezó ayer: desde ahí, y para cualquier trámite');
eq(R(`adjuntosMail_({wa_id:'${W}',sesion_ts:${AHORA-10*86400000}},null)`).map(x=>x.m),['AYER','FOTO_CAJA','PDF1','FOTO_RECETA'],'charla de hace 10 días: como mucho 3 días para atrás');
eq(R(`adjuntosMail_({wa_id:'5491100000010',sesion_ts:${AHORA-H}},null)`),null,'sin fotos: nada');
console.log(ok+' ok, '+f+' fallas');
