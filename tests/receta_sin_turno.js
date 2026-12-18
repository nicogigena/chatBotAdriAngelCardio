// Recetas por chat, versión corta (RECETA_CORTA por defecto): lo que falta de todos los remedios en un mensaje, fotos por tanda, repetir sin resumen
const fs=require('fs'),vm=require('vm');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const props={GEMINI_KEY:'x',RECETA_DIAS:'si'}; // la pregunta de los días está apagada por defecto (1.9.360): acá se prueba prendida; apagada, en receta_sin_dias.js
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'5':f==='dd/MM'?'27/11':'2026-11-27 10:00', base64Encode:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx); vm.runInContext("recetaDemoraTxt_=function(){return '';};",ctx); // 1.9.487: la demora se prueba en receta_demora.js
ctx.__env=[]; ctx.__ia=[]; ctx.__foto=[]; ctx.__cerrado=null; ctx.__roles=[];
vm.runInContext(`
 TEST_CHAT=true; __errs=[]; logError_=function(w,o,c,d){ __errs.push(o+'|'+c); };
 botText_=function(c,t){__env.push(t);return true;}; botButtons_=function(c,t,b){__env.push(t+' ['+b.map(function(x){return x.title}).join('|')+']');return true;};
 iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ __roles.push(rol+':'+(mod&&mod.id)); return __ia.shift()||{}; };
 txt_=function(k){return TXT[k]||k;};
 rcFoto_=function(){ return (__foto.shift()||[]).map(rcLimpio_); };
 rcLeer_=function(){ var x=__foto.shift(); if(!x) return {tipo:'',medico:'',items:[]}; if(Array.isArray(x)) return {tipo:'caja',medico:'',items:x.map(rcLimpio_)}; return {tipo:x.tipo,medico:x.medico||'',items:x.items.map(function(i){var l=rcLimpio_(i); if(i.suspender) l.suspender=true; if(i.por_dia) l.por_dia=i.por_dia; return l;})}; };
 cerrarTramite_=function(ctx,t,resp){ __cerrado={t:t,resp:resp,receta:datos_(ctx.c).receta,mail:ctx.c._mailReceta}; };
 catalogo_=function(){return {receta:{destino:'Natalia',campos:[{campo:'primera_consulta',obl:true}]}, identificacion:{campos:[]}};};
`,ctx);
ctx.__C={c:{wa_id:'1',tramite:'receta',datos:JSON.stringify({identificacion:{nombre_apellido:'Ana'},receta:{primera_consulta:'Si'}})}};
const P=(t,f)=>{ ctx.__env.length=0; ctx.__t=t; ctx.__f=f||''; const r=vm.runInContext('recetaChatPaso_(__C,__t,__f)',ctx); return {r:r, env:ctx.__env.slice()}; };
const R=(code)=>vm.runInContext(code,ctx);
const ST=()=>R('rcEstado_(__C.c)');
const nuevoChat=(extra)=>{ ctx.__C.c.datos=JSON.stringify(Object.assign({identificacion:{nombre_apellido:'Ana'},receta:{primera_consulta:'Si'}},extra||{})); delete ctx.__C.c._datos; ctx.__env.length=0; ctx.__cerrado=null; };
let total=0; const cuenta=x=>{ total+=x.env.length; return x; };
let ok2=0; vm.runInContext(fs.readFileSync(require('path').join(__dirname,'..','Revisar.gs'),'utf8'),ctx);
// 1.9.528 (Nico 18/12), datos inventados.
// 1) "Quién lo indicó" se pregunta una sola vez: ya se preguntó (_pq.indico) y contestó otros datos del remedio pero no eso: queda "no sabe" y no se repregunta.
nuevoChat();
R(`rcGuardar_(__C.c,{lista:[],cola:[{droga:'Ixacor (ezetimibe)',mg:'10 mg',forma:'comprimidos',x_caja:'30',foto:'si',nuevo:true,_pq:{por_dia:1,indico:1}},{droga:'Enalapril',mg:'10 mg',forma:'comprimidos',x_caja:'30',foto:'si',nuevo:true,_pq:{por_dia:1,indico:1}}],actual:null,paso:'corto',modo:'junto',cortoN:1,dias:'',fotos:[]})`);
ctx.__ia.push({items:[{droga:'Ixacor (ezetimibe)',por_dia:'1'},{droga:'Enalapril',por_dia:'1',indico:'Dra. Angel'}]});
let y=P('el ixacor uno por dia y el enalapril uno por dia de la dra');
eq(/qui[eé]n se lo indic/i.test(y.env.join(' ')),false,'no vuelve a preguntar quién lo indicó: '+y.env.join(' ').slice(0,200));
eq(((ST()&&ST().lista)||[]).concat((ST()&&ST().cola)||[]).filter(i=>/Ixacor/.test(i.droga)).map(i=>i.indico)[0] || (ctx.__cerrado?'cerrada':''),'no sabe','queda "no sabe" para Natalia');
// Camino feliz: la primera vez sí se pregunta
nuevoChat();
R(`rcGuardar_(__C.c,{lista:[],cola:[{droga:'Ixacor (ezetimibe)',mg:'10 mg',forma:'comprimidos',x_caja:'30',foto:'si',nuevo:true}],actual:null,paso:'corto',modo:'junto',cortoN:1,dias:'',fotos:[]})`);
ctx.__ia.push({items:[{droga:'Ixacor (ezetimibe)',por_dia:'1'}]});
y=P('uno por dia');
eq(/qui[eé]n se lo indic/i.test(y.env.join(' ')),true,'si nunca se preguntó, se pregunta: '+y.env.join(' ').slice(0,400));
// 2) Tres meses sin atenderse: cuenta desde la primera receta en S_receta
const hoja=(filas)=>({getLastRow:()=>filas.length,getLastColumn:()=>filas[0].length,getDataRange:()=>({getValues:()=>filas})});
const dia=n=>new Date(Date.now()-n*86400000);
ctx.__SR=hoja([['fecha','estado','wa_id','nombre_apellido','nro_afiliado','par','primera_consulta'],[dia(100),'nueva','549','Ana Perez','150000000011','00','No'],[dia(40),'nueva','549','Ana Perez','150000000011','00','No'],[dia(10),'test','549','Ana Perez','150000000099','00','No'],[dia(20),'nueva','549','Luis Gomez','150000000022','00','No']]);
R(`ss_=function(){return {getSheetByName:function(n){return n==='S_receta'?__SR:null;}};};`);
const sin=(afil,pc,at)=>R(`(function(){ var c={wa_id:'549',datos:JSON.stringify({identificacion:{nro_afiliado:'${afil}',par:'00'${at?",atendido_dra:'si'":''}},receta:{primera_consulta:'${pc}'}})}; var r=rcSinTurno_(c); return r?r.n:null; })()`);
eq(sin('150000000011','No'),2,'pide recetas hace 100 días sin atenderse: aviso (2 solicitudes)');
eq(sin('150000000022','No'),null,'hace 20 días: todavía no');
eq(sin('150000000011','Si'),null,'ya se atendió: no hay aviso');
eq(sin('150000000099','No'),null,'las de prueba no cuentan');
// 3) El informe
const res=R(`(function(){ var r=rstCalcular_(recetasPorPersona_(),{},Date.now()); return {e:r.filas.map(function(f){return f.afil+':'+f.estado.charAt(0);}),p:r.pasados}; })()`);
eq(res,{e:['150000000011:1','150000000022:2'],p:1},'el informe: primero los que pasaron los tres meses');
eq(/\u2014/.test(R('rcSinTurno_.toString()+recetasPorPersona_.toString()+txt_("receta_tres_meses")')),false,'sin la raya larga');
console.log(ok+' ok, '+fail+' fallas');
