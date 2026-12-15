// 1.9.486, caso inventado. Mandó la receta de una crema y las cajas de 4 remedios de la presión que le manda la cardióloga, escribió
// "Esta medicación me la envía la cardióloga. Solo la Dermacrem" y el bot armó la lista con los 5 y le preguntó todo de cada uno.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R("var CREMA={droga:'Dermacrem (betametasona)',mg:'',forma:'crema'}; var LIS=[CREMA,{droga:'Losacor (losartán)',mg:'100 mg'},{droga:'Corpres (nebivolol)',mg:'5 mg'},{droga:'Pelmec (amlodipina)',mg:'5 mg'},{droga:'Zarator Plus (atorvastatina + ezetimibe)',mg:'20 mg / 10 mg'}];");
const sub=t=>{ ctx.__t=t; return R("(function(){var s=rcSoloEstos_(LIS,__t); return s?s.map(function(x){return rcNom_(x);}).join(','):null;})()"); };
eq(sub('Esta medicación me la envía la cardióloga.\nSolo la Dermacrem'), 'Dermacrem (betametasona)', 'solo la X');
eq(sub('Solo necesito la receta de la dermacren'), 'Dermacrem (betametasona)', 'solo necesito, mal escrito');
eq(sub('Lo único que necesito es el Dermacrem'), 'Dermacrem (betametasona)', 'lo único');
eq(sub('El Dermacrem nada más'), 'Dermacrem (betametasona)', 'nada más');
eq(sub('Solo el Losacor y el Pelmec'), 'Losacor (losartán),Pelmec (amlodipina)', 'solo dos');
eq(sub('El Dermacrem solo cuando me pica, el Losacor uno por día'), null, 'solo cuando (dosis) no filtra');
eq(sub('Losacor solo, el Corpres 2 por día'), null, 'solo seguido de coma no filtra');
eq(sub('Solo lo uso cuando me pica'), null, 'sin nombre no filtra');
eq(sub('No solo el Losacor, necesito todos'), null, 'no solo');
eq(sub('Necesito todos'), null, 'sin solo');
eq(sub('Solo el Losacor y Corpres y Pelmec y Zarator y Dermacrem'), null, 'nombra todos no filtra');
eq(R("rcSoloMotivo_('me las envía la cardióloga')"), 'tiene_receta', 'motivo tiene receta');
eq(R("rcSoloMotivo_('solo la crema')"), 'no_pide', 'motivo no pide');
// Paso juntar con las fotos ya juntadas: "Solo la Dermacrem" no llama a la IA y deja solo esa
R("var __ia=0, __msg=''; rcIA_=function(){ __ia++; return {items:[]}; }; rcGuardar_=function(){}; rcFotosTxt_=function(){return '';}; botButtons_=function(c,t){ __msg=t; return true; }; botText_=function(c,t){ __msg=t; return true; };");
R("var ST={paso:'juntar',adjs:[{tipo:'receta',medico:'',items:[JSON.parse(JSON.stringify(CREMA))]},{tipo:'caja',items:LIS.slice(1).map(function(x){return JSON.parse(JSON.stringify(x));})}],cola:[],lista:[]}; rcEstado_=function(){return ST;};");
R("var CTX={c:{wa_id:'5490000000000',datos:'{}'}};");
eq(R("recetaChatPaso_(CTX,'Esta medicación me la envía la cardióloga.\\nSolo la Dermacrem')"), true, 'juntar contesta');
eq(R("__ia"), 0, 'sin IA');
eq(/anoto solo Dermacrem/.test(R("__msg")), true, 'dice que anota solo esa');
eq(R("LOG.some(function(l){return l[0]==='receta_solo_estos';})"), true, 'registro');
// Al juntar (Listo), quedan solo los nombrados y los demás en excl con "ya tiene la receta"
R("var __cons=null; rcPresentaciones_=function(){}; medResolver_=function(){}; rcSeguir_=function(c,st){ __cons=st; }; rcPedirInd_=function(){return false;}; rcPedirFotos_=function(c,st){ __cons=st; };");
try { R("rcConsolidar_(CTX,ST)"); } catch(e) { console.log('consolidar: '+e.message); }
const lst=R("JSON.stringify((ST.cola||[]).concat(ST.lista||[]).map(function(x){return x.droga;}))");
eq(JSON.parse(lst).length, 1, 'queda uno');
eq(/Dermacrem/.test(lst), true, 'queda Dermacrem');
eq(R("(ST.excl||[]).length"), 4, 'cuatro afuera');
eq(R("(ST.excl||[])[0].motivo"), 'tiene_receta', 'motivo ya tiene la receta');
// Camino feliz: sin "solo", al juntar quedan los 5
R("ST={paso:'juntar',adjs:[{tipo:'receta',medico:'',items:[JSON.parse(JSON.stringify(CREMA))]},{tipo:'caja',items:LIS.slice(1).map(function(x){return JSON.parse(JSON.stringify(x));})}],cola:[],lista:[]};");
try { R("rcConsolidar_(CTX,ST)"); } catch(e) { console.log('consolidar2: '+e.message); }
eq(R("(ST.cola||[]).concat(ST.lista||[]).length"), 5, 'sin solo quedan los 5');
// Bloque de preguntas: "solo necesito la Dermacrem" deja solo esa
R("ST={paso:'corto',cola:LIS.map(function(x){return JSON.parse(JSON.stringify(x));}),lista:[]}; var __pre=''; rcSeguir_=function(c,st,p){ __pre=p; };");
eq(R("recetaChatPaso_(CTX,'Los de la presión ya los tengo porque me los envía mi cardióloga, solo necesito la Dermacrem')"), true, 'bloque contesta');
eq(R("ST.cola.length"), 1, 'bloque deja uno');
eq(/ya tiene las recetas/.test(R("__pre")), true, 'dice por qué');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
