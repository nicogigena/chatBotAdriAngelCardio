// 1.9.488, caso real anonimizado (15/12). Ficha a medias por un pedido de órdenes: "Me gustaría completar la ficha en otro momento y que me envíen
// las órdenes", la IA contestó "Le envío las órdenes que ya pidió a Natalia" y no salió nada. La ficha es obligatoria para cualquier pedido.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R("txt_=function(k){ return k==='ficha_requisito' ? 'REQ {PEDIDO} / {QUIEN}' : k; };");
const pp=t=>{ ctx.__t=t; return R("fichaPostergaPide_(__t)"); };
eq(pp('Me gustaría completar la ficha en otro momento y que me envíen las ordenese solicitadas anteriormente'), true, 'caso real');
eq(pp('La ficha la sigo mañana'), true, 'la ficha mañana');
eq(pp('Ahora no puedo, después le mando. Pero envíenme la orden'), true, 'que le manden la orden');
eq(pp('Después de la ficha quiero otra receta'), false, 'después de la ficha no es postergar');
eq(pp('Operación de cáncer de colon, hace 3 años'), false, 'respuesta normal');
eq(pp('Mañana tengo turno con el cardiólogo'), false, 'mañana sin ficha ni pedido');
R("var CAT={estudios:{destino:'Natalia'},otra_orden:{destino:'Natalia'},receta:{destino:'Natalia'},derivacion_especialista:{destino:'Pablo'}};");
const req=(tr,esp)=>{ ctx.__tr=tr; ctx.__esp=esp; return R("fichaRequisitoTxt_({tramite:__tr},CAT,{_espera:__esp})"); };
eq(req(R('FICHA_T'),'estudios'), 'REQ sus órdenes / Natalia', 'órdenes, Natalia');
eq(req(R('FICHA_T'),'receta'), 'REQ sus recetas / Natalia', 'recetas');
eq(/Pablo$/.test(req(R('FICHA_T'),'derivacion_especialista')), true, 'derivación, Pablo');
eq(req(R('FICHA_T'),'primera_vez'), '', 'turno: no aplica');
eq(req(R('FICHA_T'),''), '', 'ficha sin pedido esperando: no aplica');
eq(req('estudios','estudios'), '', 'fuera de la ficha: no aplica');
const pr=t=>{ ctx.__t=t; return R("FICHA_PROMETE_RE.test(__t)"); };
eq(pr('Entiendo perfectamente. Le envío las órdenes que ya pidió a Natalia y, cuando quiera, podemos completar la ficha desde donde quedó.'), true, 'promesa real');
eq(pr('Ya le aviso a Natalia.'), true, 'ya le aviso a Natalia');
eq(pr('Gracias. ¿Tiene alergia a algún remedio?'), false, 'pregunta normal');
// El código: el pedido antes de la IA y la promesa después
const code=fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8');
eq(/fichaPostergaPide_\(uPo\.content\)/.test(code) && /'ficha_postergada'/.test(code), true, 'red antes de la IA');
eq(/FICHA_PROMETE_RE\.test\(respuesta\)/.test(code) && /'ficha_promesa_quitada'/.test(code), true, 'red después de la IA');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
