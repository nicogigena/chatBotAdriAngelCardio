const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const cat={}; parseCSV(fs.readFileSync(require('path').join(__dirname, '..', 'config', 'tramites.csv'),'utf8').replace(/^﻿/,'')).slice(1).forEach(r=>{const [t,dest,tramo,campo,guia,opc,obl,act]=r;if(!t||!campo||campo[0]=='['||act=='no')return;(cat[t]=cat[t]||{destino:dest,campos:[]}).campos.push({campo,tramo,guia,opciones:opc,obl:obl!=='no'});});
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,__cat:cat,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='HORARIO_PABLO'?'9-13,16-18':null,setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>({u:'4',H:'10',m:'0'}[f]||'2026-11-19 10:00')}};
vm.createContext(ctx); vm.runInContext(code,ctx);
vm.runInContext(`
var __env=[], __resp=[];
catalogo_=function(){return __cat;}; reglas_=function(){return 'R';}; conocimiento_=function(){return 'C';}; iaActiva_=function(){return true;}; iaLimiteDia_=function(){return false;};
iaHistorial_=function(){return [{role:'user',content:'hola'}];}; iaLlamar_=function(){return __resp.shift();};
api_=function(p){ __env.push(p); return {ok:true,id:'w'}; }; logMsg_=function(){}; notify_=function(){}; guardarSolicitud_=function(){}; guardarPaciente_=function(){};
txt_=function(k){return k;}; excedeMensajes_=function(){return false;};
var C={c:{wa_id:'549',estado:'bot',consentimiento:'si',tramite:'primera_vez',datos:'{}',pendientes:'',ia_turnos:0,sesion_ts:1}};
`,ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fail=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b);if(A===B)ok++;else{fail++;console.log('FALLA',m,'\n got',A,'\n exp',B);}};

const P=(txt,t,fc)=>R(`pulirRespuesta_(`+JSON.stringify(txt)+`,'`+t+`',{identificacion:{ficha_clinica:'`+(fc||'')+`'}},__cat)`);
let o=P('Bien, Pablo le va a asignar el turno. Antes necesito que me responda algunas preguntas para completar su ficha.|| Vamos de a poco. ¿La consulta es para usted, o escribe por otra persona como familiar o cuidador?','derivacion_especialista');
eq(/Pablo/.test(o),false,'sin Pablo en derivación'); eq(/para usted/.test(o),true,'queda la pregunta');
o=P('Bien, Pablo le va a asignar el turno. Antes necesito que me responda algunas preguntas para completar su ficha.|¿Cuál es la modalidad que prefiere? La doctora prefiere que la primera consulta sea en persona, en el consultorio. ¿Puede venir, o la prefiere virtual?','primera_vez','si (bot 20/11/2026)');
eq(/completar su ficha/.test(o),false,'ficha completa: sin aviso de completarla'); eq(/consultorio/.test(o),true,'queda la pregunta de modalidad');
o=P('Bien, Pablo le va a asignar el turno. Antes necesito que me responda algunas preguntas para completar su ficha.|| ¿Ya se atendió con la Dra. Angel por PAMI, o sería su primera consulta?','primera_vez','');
eq(/Pablo/.test(o),true,'turno de Pablo: no se toca');
const PU=(txt,t,u)=>R(`pulirRespuesta_(`+JSON.stringify(txt)+`,'`+t+`',{identificacion:{}},__cat,`+JSON.stringify(u)+`)`);
eq(PU('Lo siento mucho. Gracias por contarlo. ¿Cuál es su escolaridad?','primera_vez','viudo'),'Gracias por contarlo. ¿Cuál es su escolaridad?','viudo a secas: sin pésame');
eq(/Lo siento/.test(PU('Lo siento mucho, lamento su pérdida. ¿Cuál es su escolaridad?','primera_vez','Viudo, mi señora falleció hace un mes')),true,'lo cuenta: queda la frase');
eq(/Lamento que/.test(PU('Lamento que se sienta mal. ¿Cuál es su escolaridad?','primera_vez','me duele')),true,'empatía por un síntoma no se toca');
console.log(o); console.log(ok+' ok, '+fail+' fallas');
