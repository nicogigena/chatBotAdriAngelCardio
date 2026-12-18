const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
// 1.9.520 (A58, A56, A62, casos reales del 17/12, datos inventados): las frases se cortaban después de "Dra." y salían "Para saber si la
// entrevista la va a dar la Dra." y, aparte, "Angel. Lo atiende…", o "con la Dra. Vamos de a poco" sin el "Angel". Y "Disculpe la demora en
// responderle." salió a los 2 minutos en un chat derivado: el camino de derivar no limpiaba las disculpas.
eq(R(`frases_('Como nunca se atendió con la Dra. Angel. Vamos de a poco, le voy pidiendo datos.')`),['Como nunca se atendió con la Dra. Angel.','Vamos de a poco, le voy pidiendo datos.'],'"Dra. Angel" queda entero');
eq(R(`frases_('Lo atiende el Dr. Pérez. La Sra. Gómez llamó. Lic. Ruiz.')`).length,3,'Dr., Sra. y Lic. tampoco cortan');
eq(R(`frases_('Listo. ¿Algo más? Sí.')`),['Listo.','¿Algo más?','Sí.'],'camino feliz: las frases comunes se cortan igual');
// sinEmpalme_ deja una sola pregunta y no corta en "Dra."
const e=R(`sinEmpalme_('Como nunca se atendió con la Dra. Angel, le pido la ficha. ¿Cuánto pesa? ¿Y cuánto mide?', false)`);
eq(/Dra\. Angel/.test(e) && !/Y cuánto mide/.test(e),true,'sinEmpalme_ conserva "Dra. Angel": '+e);
// ningún split por frases del código queda sin la guarda
const src=require('fs').readFileSync(require('path').join(__dirname,'..','Code.gs'),'utf8');
const sueltos=(src.match(/\.split\(\/[^\n]*?\(\?<=\[[.?!;…]+\]\)\\s\+[^\n]*?\/\)/g)||[]).filter(x=>x.indexOf('[Dd]ra?')<0);
eq(sueltos.length,0,'todos los cortes de frase llevan la guarda: '+sueltos.slice(0,2).join(' | '));
// la disculpa por demora en el camino de derivar
R(`var __out=[]; botText_=function(ctx,t){__out.push(t);}; guardarSolicitud_=function(){}; notify_=function(){}; etiquetaBot_=function(){}; pruebaAviso_=function(){};`);
const d1=R(`(function(){ __out=[]; LOG.length=0; var c={wa_id:'1',tramite:'',estado:'bot',ultimo_in_ts:Date.now()-120000,datos:'{}'}; derivar_({c:c},'x','Disculpe la demora en responderle. Pablo le escribe en su horario.','Pablo'); return [__out[0], LOG.map(function(l){return l[0];})]; })()`);
eq(d1[0],'Pablo le escribe en su horario.','a los 2 minutos se saca "Disculpe la demora"');
eq(d1[1].indexOf('disculpa_quitada')>=0,true,'registro disculpa_quitada');
const d2=R(`(function(){ __out=[]; var c={wa_id:'1',tramite:'',estado:'bot',ultimo_in_ts:Date.now()-3*3600000,datos:'{}'}; derivar_({c:c},'x','Disculpe la demora en responderle. Pablo le escribe en su horario.','Pablo'); return __out[0]; })()`);
eq(/^Disculpe la demora/.test(d2),true,'con 3 horas de demora real, queda');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
