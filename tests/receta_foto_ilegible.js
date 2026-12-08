// 1.9.425, caso real (datos inventados): mandó 3 fotos de cajas y el bot contestó una línea por foto: dos leídas y, en el medio,
// "Recibí la foto, pero no pude leer bien los remedios. Si puede, mándela de nuevo…". Le resultó contradictorio.
// Ahora la que no se leyó va al final, en una frase, y si ya había escrito sus remedios no se le pide que la reenvíe.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>({GEMINI_KEY:'x'})[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:()=>'2026-12-04 10:00', base64Encode:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
ctx.__env=[]; ctx.__ia=[]; ctx.__foto=[];
vm.runInContext(`
 TEST_CHAT=true; logError_=function(){}; __pend=[];
 botText_=function(c,t){__env.push(t);return true;}; botButtons_=function(c,t,b){__env.push(t+' ['+b.map(function(x){return x.title}).join('|')+']');return true;};
 iaLlamar_=function(){ return __ia.shift()||{}; }; txt_=function(k){return TXT[k]||k;};
 rcLeer_=function(){ var x=__foto.shift(); if(!x) return {tipo:'',medico:'',items:[]}; return {tipo:'caja',medico:'',items:x.map(rcLimpio_)}; };
 rcFotosSesion_=function(){return [];};
 catalogo_=function(){return {receta:{destino:'Natalia',campos:[{campo:'primera_consulta',obl:true}]}, identificacion:{campos:[]}};};
`,ctx);
const R=(code)=>vm.runInContext(code,ctx);
const nuevo=(charla,ia)=>{ ctx.__C={mid:'m',pendientes:[],c:{wa_id:'5491100000003',tramite:'receta',sesion_ts:1,datos:JSON.stringify({identificacion:{nombre_apellido:'Paciente De Prueba'},receta:{primera_consulta:'Si'}})}}; ctx.__env.length=0; if(ia) ctx.__ia.push(ia); ctx.__ch=charla||''; R("recetaChatInicio_(__C,'',__ch)"); ctx.__env.length=0; };
// Las 3 fotos llegan seguidas (con la espera de producción: ctx.pendientes) y se contestan una sola vez, al terminar la tanda
const tanda=(fotos)=>{ fotos.forEach((f,i)=>{ ctx.__foto.push(f); ctx.__f='f'+i; R("recetaChatPaso_(__C,'',__f)"); }); R('rcFotosListas_(__C, rcEstado_(__C.c))'); const e=ctx.__env.slice(); ctx.__env.length=0; return e; };
const LOS=[{droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30'}], DBI=[{droga:'D.B.I. AP Forte (metformina)',mg:'1 g',forma:'comprimidos',x_caja:'60'}];
const FIN='\n\nSi tiene más, mándelas. Cuando termine, toque *Listo*. [Listo, es todo]';

// 1) 3 fotos, 2 leídas y 1 no, sin remedios escritos antes
nuevo();
let e=tanda([LOS,null,DBI]);
eq(e,['📦 Losartán, 50 mg, 30 comprimidos.\n📦 D.B.I. AP Forte (metformina), 1 g, 60 comprimidos.\nUna foto no la pude leer bien.'+FIN],'2 leídas y 1 no: las leídas y, al final, una frase');
eq(/mándela de nuevo/.test(e[0]),false,'no va la línea larga en el medio');
// 2) lo mismo con los remedios ya escritos (A1)
nuevo('Losartan 50 / DBI AP Forte 1g',{items:[{droga:'Losartán',mg:'50 mg'},{droga:'D.B.I. AP Forte',mg:'1 g'}]});
e=tanda([LOS,null,DBI]);
eq(e,['📦 Losartán, 50 mg, 30 comprimidos.\n📦 D.B.I. AP Forte (metformina), 1 g, 60 comprimidos.\nUna foto no la pude leer bien.'+FIN],'con remedios escritos: igual, sin pedir que la reenvíe');
// 3) dos que no se leyeron y una sí
nuevo(); e=tanda([null,LOS,null]);
eq(e,['📦 Losartán, 50 mg, 30 comprimidos.\n2 fotos no las pude leer bien.'+FIN],'2 ilegibles: en plural, una sola frase');
// 4) todas ilegibles y ya había escrito sus remedios: no se le pide que las reenvíe
nuevo('Losartan 50',{items:[{droga:'Losartán',mg:'50 mg'}]});
e=tanda([null]);
eq(e,['Una foto no la pude leer bien, pero se la paso igual a Natalia.'+FIN],'ilegible con remedios escritos: no pide reenviar');
eq(R('rcEstado_(__C.c).fotos.length'),1,'la foto queda para adjuntar en el mail');
// 5) todas ilegibles y nada escrito: sigue como antes
nuevo(); e=tanda([null]);
eq(e,['Recibí la foto, pero no pude leer bien los remedios. Si puede, mándela de nuevo más de cerca o escríbame los nombres.'+FIN],'todo ilegible y nada escrito: se le pide de nuevo, como antes');
nuevo(); e=tanda([null,null]);
eq(e,['Recibí la foto, pero no pude leer bien los remedios. Si puede, mándela de nuevo más de cerca o escríbame los nombres. (me llegó 2 veces)'+FIN],'dos ilegibles y nada escrito: como antes');
// 6) camino de siempre: todas leídas, y la misma foto dos veces
nuevo(); e=tanda([LOS,LOS,DBI]);
eq(e,['📦 Losartán, 50 mg, 30 comprimidos. (me llegó 2 veces)\n📦 D.B.I. AP Forte (metformina), 1 g, 60 comprimidos.'+FIN],'todas leídas: igual que antes');
eq(e.length,1,'una tanda de fotos: siempre un solo mensaje');
console.log(ok+' ok, '+fail+' fallas');
