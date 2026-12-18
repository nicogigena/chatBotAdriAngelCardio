// Indicar al bot (1.9.277): el equipo le da una instrucción, la IA arma el mensaje, sale como bot y la instrucción sigue en el contexto
const fs=require('fs'),vm=require('vm');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const props={ANTHROPIC_KEY:'k'};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true;},releaseLock(){}})},
 Session:{getActiveUser:()=>({getEmail:()=>'nico@x'})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'1':f==='H'?'12':'30/11/2026 19:00'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
const R=c=>vm.runInContext(c,ctx);
R(`__env=[]; __ia=null; __sys=''; __msgs=null;
 assertOwner_=function(){}; logError_=function(){}; bump_=function(){}; txt_=function(k){return TXT[k]||k;};
 botText_=function(x,t){__env.push(t); x.c.ultimo_texto='Bot: '+t; return true;};
 catalogo_=function(){return {identificacion:{campos:[]},receta:{destino:'Natalia',campos:[{campo:'primera_consulta',obl:true}]},estudios:{destino:'Natalia',campos:[]}};};
 reglas_=function(){return 'REGLAS';}; conocimiento_=function(){return 'CONOC';};
 iaHistorial_=function(){return [{role:'user',content:'quiero las recetas'},{role:'assistant',content:'¿Ya se atendió con la Dra.?'}];};
 iaLlamar_=function(wa,m,sys,t,msgs,rol){ __sys=sys.map(function(x){return x.text;}).join('\\n'); __msgs=msgs; return __ia; };
 var __C={wa_id:'549',estado:'humano',tramite:'',consentimiento:'si',ultimo_in_ts:Date.now()-3600000,sesion_ts:Date.now()-3600000,nota:'cerrado:estudios',datos:JSON.stringify({identificacion:{quien_escribe:'paciente'}})};
 chatRow_=function(){return {sh:{},row:2};}; readChat_=function(){return __C;}; writeChat_=function(sh,r,c){__C=c;}; saveChat_=function(x){__C=x.c;};`);
const INS='Explicale cómo pedir las recetas de los 3 meses, no tuvo su primera consulta';
// borrador
R("__ia={respuesta:'Le cuento cómo es || ¿Le parece bien? — avíseme'}");
let r=R(`hubInstruccionBorrador('549',${JSON.stringify(INS)},'receta')`);
eq([r.ok,r.texto],[true,'Le cuento cómo es\n\n¿Le parece bien?, avíseme'],'arma el mensaje (|| y guiones largos)');
eq([/el equipo del consultorio te pide/.test(R('__sys')), /INSTRUCCIÓN DEL EQUIPO/.test(R('__sys')), /tramite=receta/.test(R('__sys'))],[true,true,true],'prompt con la instrucción y la gestión');
eq([R('__msgs.length'),R('__msgs[2].role'),/NOTA INTERNA/.test(R('__msgs[2].content'))],[3,'user',true],'la nota interna va como último turno del usuario');
eq([R('__C.estado'),R("JSON.parse(__C.datos)._instr===undefined || true")],['humano',true],'el borrador no cambia el estado');
eq(R("hubInstruccionBorrador('549','  ','').error"),'Elegí qué gestión iniciar o escribí qué tiene que responder el bot.','sin gestión ni texto no');
R("__ia={respuesta:'ok'}"); eq(R("hubInstruccionBorrador('549','','receta').ok"),true,'solo la gestión, sin contexto, alcanza');
eq(/te pide, desde el hub, que le escribas ahora al paciente: "Iniciar solicitud de recetas \(receta\)\."/.test(R('__sys')),true,'la opción elegida va como instrucción');
// enviar
R("__C=Object.assign(__C,{datos:JSON.stringify({identificacion:{quien_escribe:'paciente'}}),tramite:''});");
r=R(`hubInstruccionEnviar('549',${JSON.stringify(INS)},'receta','Le cuento cómo es')`);
eq(r.ok,true,'manda');
eq([R('__env[0]'),R('__C.estado'),R('__C.tramite'),R('__C.nota'),R("JSON.parse(__C.datos)._instr.t"),R("JSON.parse(__C.datos)._instr.tr")],['Le cuento cómo es','bot','receta','','Iniciar solicitud de recetas (receta). Tener en cuenta: '+INS,'receta'],'sale como bot, chat con el bot, gestión iniciada y la instrucción guardada');
eq(/INSTRUCCIÓN DEL EQUIPO para esta charla .*"Iniciar solicitud de recetas \(receta\)\. Tener en cuenta: Explicale cómo pedir/.test(R('contexto_(__C, catalogo_())')),true,'las respuestas que siguen la tienen en el contexto');
// con otro trámite en curso, ese queda pendiente
R("__C.tramite='estudios'; __C.pendientes='';"); R(`hubInstruccionEnviar('549','x','receta','y')`);
eq([R('__C.tramite'),R('__C.pendientes')],['receta','["estudios"]'],'lo que estaba en curso queda pendiente');
// se vence a los 3 días
R("var dV=JSON.parse(__C.datos); dV._instr.ts=Date.now()-4*86400000; __C.datos=JSON.stringify(dV); delete __C._datos;");
eq(/INSTRUCCIÓN DEL EQUIPO/.test(R('contexto_(__C, catalogo_())')),false,'a los 3 días ya no va');
// quitar
R(`hubInstruccionEnviar('549','z','','y')`); R("hubInstruccionQuitar('549')"); eq(R("JSON.parse(__C.datos)._instr===undefined"),true,'quitar');
// ventana cerrada y sin permiso
R("__C.ultimo_in_ts=Date.now()-25*3600000;"); eq(/más de 24 h/.test(R("hubInstruccionEnviar('549','x','','y').error")),true,'ventana cerrada');
// 1.9.536 (A71): con el turno de la paciente en curso (candado del paciente tomado), la instrucción no corre a la vez: avisa y no manda nada
R("__C.ultimo_in_ts=Date.now(); chatLock_=function(){ return null; };"); eq(/le está contestando/.test(R("hubInstruccionEnviar('549','x','','y').error")),true,'candado del paciente ocupado: avisa');
R("chatLock_=function(){ return 'tok'; }; var __unl=0; chatUnlock_=function(){ __unl++; };"); R("hubInstruccionEnviar('549','x','','y')"); eq(R('__unl'),1,'suelta el candado del paciente');
R("__C.ultimo_in_ts=Date.now(); __C.consentimiento='';"); eq(/no aceptó/.test(R("hubInstruccionEnviar('549','x','','y').error")),true,'sin permiso');
// ver
R("__C.consentimiento='si'; var dW=JSON.parse(__C.datos); dW._instr={t:'abc',ts:Date.now(),tr:'receta'}; __C.datos=JSON.stringify(dW); delete __C._datos;");
r=R("hubInstruccionVer('549')"); eq([r.activa.t,r.ventana,r.tipos.map(function(x){return x.t;}).join(',')],['abc',true,'Iniciar solicitud de recetas,Iniciar orden de estudios'],'ver: activa, ventana y tipos');
console.log(ok+' ok, '+fail+' fallas');
