// 1.9.403, caso real (anonimizado): turno de control con dos derivaciones en cola. El mail a Pablo salió con sexo, estado civil, escolaridad y
// domicilio en "falta"; la ficha se completó después, para las derivaciones, y Pablo no se enteró.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`var __mails=[], __hoja=null;
notify_=function(ctx,a,dst,extra){ __mails.push([a,dst,extra]); }; fichaFila_=function(){ return __hoja ? {o:__hoja} : null; }; telChat_=function(w){ return '+'+w; };
var C={wa_id:'5491100000000',tramite:'',datos:'{}'}, ID={nombre_apellido:'Ana Prueba',nro_afiliado:'111122223333',par:'00'};`,ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b); if(A===B)ok++; else {fa++; console.log('FALLA',m,'\n got',A,'\n exp',B);} };
const R=(s)=>vm.runInContext(s,ctx);
// Al mandar el turno faltaban los 4: queda anotado
R(`var D={control:{modalidad:'virtual',disponibilidad:'lunes a la mañana'}}; __hoja=null; turnoFaltaMarcar_(C,'control',D,ID);`);
eq(R('D._turnoFalta.f'),['sexo','estado_civil','escolaridad','direccion','referente_mail'],'quedan anotados los 5 que faltaban (1.9.408: también el correo del referente)');
// Turno siguiente, en la ficha y todavía a medias: no sale nada
R(`C.tramite='ficha_clinica'; D.ficha_clinica={sexo:'Femenino',estado_civil:'Viuda'}; __mails=[]; turnoFaltaCompletar_({c:C},D,ID,false);`);
eq([R('__mails.length'),!!R('D._turnoFalta')],[0,true],'a medias: espera');
// Completa todo: un mail a Pablo con los 4
R(`D.ficha_clinica.escolaridad='Secundario completo'; D.ficha_clinica.direccion='Calle Inventada 123'; D.ficha_clinica.referente_mail='referente@ejemplo.com'; turnoFaltaCompletar_({c:C},D,ID,false);`);
eq([R('__mails.length'),R('__mails[0][1]'),R('__mails[0][0]')],[1,'Pablo','Datos para el turno'],'sale un mail a Pablo');
eq(/Sexo: Femenino[\s\S]*Estado civil: Viuda[\s\S]*Escolaridad: Secundario completo[\s\S]*Domicilio: Calle Inventada 123[\s\S]*Correo del referente: referente@ejemplo\.com/.test(R('__mails[0][2]')),true,'con los 5 datos');
eq(!!R('D._turnoFalta'),false,'y se olvida: no sale dos veces');
// Al cerrar el pedido con datos a medias: sale con lo que hay y dice qué sigue faltando
R(`D={control:{modalidad:'virtual'}}; turnoFaltaMarcar_(C,'control',D,ID); D.ficha_clinica={sexo:'Femenino'}; __mails=[]; turnoFaltaCompletar_({c:C},D,ID,true);`);
eq(/Sexo: Femenino[\s\S]*Sigue faltando: estado civil, escolaridad, domicilio, correo del referente/.test(R('__mails[0][2]')),true,'al cerrar: lo que hay y lo que sigue faltando');
// Los datos ya estaban en la hoja Fichas: no se anota nada (el camino de siempre)
R(`__hoja={sexo:'Femenino',estado_civil:'Casada',escolaridad:'Primario',direccion:'Calle 1',referente_mail:'no tiene'}; D={control:{}}; turnoFaltaMarcar_(C,'control',D,ID);`);
eq(!!R('D._turnoFalta'),false,'con la ficha completa no queda nada pendiente');
// Otro trámite que no llena la ficha: no lee la hoja ni manda nada
R(`__hoja=null; D={control:{}}; turnoFaltaMarcar_(C,'control',D,ID); C.tramite='consulta'; __mails=[]; turnoFaltaCompletar_({c:C},D,ID,false);`);
eq([R('__mails.length'),!!R('D._turnoFalta')],[0,true],'en otro trámite espera');
// Pasados 7 días se olvida
R(`D._turnoFalta.ts=Date.now()-8*86400000; C.tramite='ficha_clinica'; turnoFaltaCompletar_({c:C},D,ID,false);`);
eq(!!R('D._turnoFalta'),false,'a los 7 días se olvida');
// Recetas u otros trámites: no se marca
R(`D={receta:{}}; turnoFaltaMarcar_(C,'receta',D,ID);`);
eq(!!R('D._turnoFalta'),false,'solo turnos');
console.log(ok+' ok, '+fa+' fallas');
