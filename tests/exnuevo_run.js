// ExamenRecetasNuevo.gs con una IA simulada: que el examen corra de punta a punta, en lotes, con las dos hojas (Examen_recetas_nuevo, una fila por charla, y
// Examen_recetas_nuevo_resumen) y que el bot pase los escenarios N1 a N10. Las charlas viejas (J1 a J10, R13 y R14) se corren con la misma IA simulada solo
// para ver que no tiran error: la IA simulada no las conoce, así que algunas fallan (es lo esperado). Datos inventados.
const fs=require('fs'),vm=require('vm'),path=require('path');
const store={}, props={}, hojas={}, triggers=[];
const mkHoja=()=>{ const filas=[]; return { filas, clear(){filas.length=0;}, appendRow(r){filas.push(r.slice());}, getLastRow(){return filas.length;}, getMaxRows(){return filas.length||1;}, getMaxColumns(){return 20;}, setFrozenRows(){}, setColumnWidth(){},
  getRange(r,c,n,m){ return { setValues(v){ v.forEach((f,i)=>{ filas[r-1+i]=f.slice(); }); return this; }, getValues(){ const out=[]; for(let i=0;i<(n||1);i++) out.push((filas[r-1+i]||[]).slice(0,m||undefined)); return out; }, setFontWeight(){return this;}, setWrap(){return this;}, setVerticalAlignment(){return this;}, setNumberFormat(){return this;} }; } }; };
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]===undefined?null:props[k],setProperty:(k,v)=>{props[k]=String(v);},deleteProperty:k=>{delete props[k];},getProperties:()=>Object.assign({},props)})},
 LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true;},releaseLock(){}})},
 ScriptApp:{getProjectTriggers:()=>triggers.slice(),deleteTrigger:t=>{const i=triggers.indexOf(t); if(i>=0) triggers.splice(i,1);},newTrigger:fn=>({timeBased:()=>({after:()=>({create:()=>{triggers.push({getHandlerFunction:()=>fn});}})})})},
 Logger:{log(){}},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'1':f==='dd/MM'?'30/11':'2026-11-30 23:00'}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8')+'\n'+['Examen.gs','ExamenModelos.gs','ExamenCharlas.gs','ExamenRecetasNuevo.gs'].map(f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')).join('\n'),ctx);
ctx.__hojas=hojas; ctx.__mk=mkHoja;
vm.runInContext(`
 txt_=function(k){return TXT[k]||k;};
 ss_=function(){ return { getSheetByName:function(n){ return __hojas[n]||null; }, insertSheet:function(n){ return __hojas[n]=__mk(); }, deleteSheet:function(h){ Object.keys(__hojas).forEach(function(k){ if(__hojas[k]===h) delete __hojas[k]; }); } }; };
 iaLlamar_=function(wa,mod,sys,tools,msgs,rol){
   var u=String((msgs[msgs.length-1]||{}).content||'');
   if (rol==='receta_lista') { var t=u.replace(/^[\\s\\S]*Mensaje del paciente: /,'').toLowerCase(); var it=[];
     if (/enalapril/.test(t)) it.push(/trae 30/.test(t)?{droga:'Enalapril',mg:'10 mg',forma:'comprimidos',x_caja:'30'}:{droga:'Enalapril',mg:'10 mg',forma:'comprimidos'});
     if (/gotas del glaucoma/.test(t)) it.push({droga:'Gotas para el glaucoma',forma:'gotas'});
     if (/krytantek/.test(t)) it.push(/ofteno/.test(t)?{droga:'Krytantek',forma:'gotas',nombre_real:'Timolol'}:{droga:'Krytantek',nombre_real:'Timolol'});
     if (/losarcor/.test(t)) it.push({droga:'Losarcor',mg:'50 mg',nombre_real:'Losartán'});
     return {items:it, termino:/listo|es todo/.test(t)&&!it.length}; }
   if (rol==='receta_corta') { var L=JSON.parse(u.match(/Remedios: (\\[.*?\\])\\n/)[1]); var t2=u.toLowerCase();
     var its=L.map(function(x){ var y={droga:x.droga}; var d=x.droga.toLowerCase();
       y.por_dia='1';
       if (/krytantek/.test(d)) { y.cajas='2'; y.indico='oftalmóloga'; }
       else if (/raquiferol/.test(d)) { y.cajas='1'; y.indico='Dra. Angel'; }
       else y.indico = /cabecera/.test(t2)?'médico de cabecera anterior':/cardi[oó]logo/.test(t2)?'cardiólogo':/doctora|angel/.test(t2)?'Dra. Angel':'';
       return y; });
     var dm=t2.match(/quedan (\\d+) d/); return {items:its, dias: dm? dm[1]+' días':''}; }
   if (rol==='receta_presentacion') { var L2=JSON.parse(u.replace('Remedios: ','')); return {items:L2.map(function(x){ return /krytantek/i.test(x.remedio)?{n:x.n,forma:'gotas',unidad:'frasco',envase:false}:/raquiferol/i.test(x.remedio)?{n:x.n,forma:'ampollas',unidad:'ampolla',envase:false}:{n:x.n}; })}; }
   return null; };
`,ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {fa++; console.log('FALLA',m,'\n got',JSON.stringify(a),'\n exp',JSON.stringify(b));} };
const R=s=>vm.runInContext(s,ctx);
const limpiar=()=>{ Object.keys(hojas).forEach(k=>delete hojas[k]); delete props.EXRN_ESTADO; triggers.length=0; };
const esc=R('exRnEscenarios_()'); eq(esc.length,22,'22 escenarios (12 viejos y 10 nuevos)'); eq(new Set(esc.map(e=>e.id)).size,22,'ids únicos');
// N1 a N10 con la IA simulada: todas bien
props.EX_FILTRO_RN='N1,N2,N3,N4,N5,N6,N7,N8,N9,N10'; limpiar(); R('examenRecetasNuevo()');
let h=hojas['Examen_recetas_nuevo'], rs=hojas['Examen_recetas_nuevo_resumen'];
eq(!!h&&!!rs,true,'deja las dos hojas'); eq(h.filas[0].length,9,'encabezado de 9 columnas'); eq(h.filas.length,11,'una fila por charla (10) más el encabezado');
h.filas.slice(1).filter(r=>r[3]!=='SÍ').forEach(r=>console.log('FALLA',r[0],String(r[4]).slice(0,200)));
eq(h.filas.slice(1).filter(r=>r[3]==='SÍ').length,10,'N1 a N10 pasan con la IA simulada');
eq(/PACIENTE:/.test(h.filas[1][5])&&/BOT:/.test(h.filas[1][5]),true,'la charla entera queda en una celda, paso por paso');
eq(rs.filas[1][1],'10 de 10 charlas bien','el resumen cuenta las charlas bien'); eq(rs.filas.length,4+10,'una fila por escenario en el resumen');
eq(props.EXRN_ESTADO,undefined,'borra el estado del lote al terminar'); eq(R('EX_SIN_ESCRIBIR'),false,'deja EX_SIN_ESCRIBIR como estaba'); eq(R('TEST_CHAT'),false,'deja TEST_CHAT como estaba');
// EX_REPETICIONES
props.EX_REPETICIONES='2'; props.EX_FILTRO_RN='N8,N9'; limpiar(); R('examenRecetasNuevo()'); eq(hojas['Examen_recetas_nuevo'].filas.length-1,4,'2 escenarios x 2 vueltas'); delete props.EX_REPETICIONES;
// el filtro viejo EX_FILTRO_RC sigue valiendo
delete props.EX_FILTRO_RN; props.EX_FILTRO_RC='N8'; limpiar(); R('examenRecetasNuevo()'); eq(hojas['Examen_recetas_nuevo'].filas.length-1,1,'EX_FILTRO_RC sigue valiendo'); delete props.EX_FILTRO_RC;
// el lote se corta y se relanza solo, deja el resumen en cada pausa y sigue donde quedó
props.EX_FILTRO_RN='N1,N2,N3,N4,N5'; limpiar(); R('EXRN_MIN_POR_LOTE=-1'); R('examenRecetasNuevo()');
eq(triggers.length,1,'se relanzó con un disparador'); eq(!!props.EXRN_ESTADO,true,'dejó el estado');
const hechas=hojas['Examen_recetas_nuevo'].filas.length-1; eq(hechas<5,true,'cortó antes de terminar ('+hechas+')');
eq(hechas===0||!!hojas['Examen_recetas_nuevo_resumen'],true,'el resumen se actualiza en cada pausa');
R('EXRN_MIN_POR_LOTE=3.8'); R('exRecetasNuevoLote()'); eq(hojas['Examen_recetas_nuevo'].filas.length-1,5,'el segundo lote termina las 5'); eq(props.EXRN_ESTADO,undefined,'y borra el estado');
// las charlas viejas corren sin tirar error (algunas fallan con la IA simulada: es lo esperado)
props.EX_FILTRO_RN='J1,J2,J3,J4,J5,J6,J7,J8,J9,J10,R13,R14'; limpiar(); R('examenRecetasNuevo()');
eq(hojas['Examen_recetas_nuevo'].filas.length-1,12,'las 12 charlas viejas dejan su fila'); eq(hojas['Examen_recetas_nuevo'].filas.slice(1).some(r=>/ERROR/.test(String(r[4]))&&!/faltó|no /.test(String(r[4]))),false,'ninguna tira error de código');
// Frenar
triggers.push({getHandlerFunction:()=>'exRecetasNuevoLote'}); R('examenRecetasNuevoFrenar()'); eq(triggers.length,0,'Frenar saca el disparador');
// Parte R de Haiku 10 (1.9.567): las 22 charlas con Haiku forzado, en la hoja de Haiku 10 con sus 15 columnas, mensajes salientes y el modelo que habría usado producción
limpiar(); delete props.EX_FILTRO_RN; delete props.EX_FILTRO_RC; props.H10_VUELTAS='1'; props.H10_VUELTAS_BOT='1';
R("var __f0=[]; var __ia0=iaLlamar_; iaLlamar_=function(){ __f0.push(EX_MODELO_FORZADO&&EX_MODELO_FORZADO.id||''); IA_ULT_MODELO=EX_MODELO_FORZADO||{id:'claude-sonnet-5-5'}; return __ia0.apply(this,arguments); };"); R('PROPS_MEMO=null');
R('examenBotHaiku10R()');
const hh=hojas['Examen_bothaiku10']; eq(!!hh,true,'la parte R escribe en la hoja de Haiku 10'); eq(hh.filas[0].length,15,'las 15 columnas de Haiku 10');
eq(hh.filas.length-1,44,'por charla de recetas: 1 vuelta con el bot y 1 con Haiku (44)'); eq(hh.filas.slice(1).filter(r=>r[2]==='bot').length,22,'22 vueltas del bot'); eq(hh.filas.slice(1).filter(r=>r[2]==='haiku').length,22,'22 vueltas con Haiku'); eq(hh.filas[1][2]+hh.filas[2][2],'bothaiku','primero la vuelta del bot y después la de Haiku, una tras otra');
eq(hh.filas.slice(1).every(r=>typeof r[5]==='number'),true,'mensajes salientes contados');
eq(hh.filas.slice(1).some(r=>/Haiku x\d+/.test(r[13])),true,'modelos usados: Haiku'); eq(hh.filas.slice(1).some(r=>/(Haiku|Sonnet) x\d+/.test(r[14])),true,'la columna en producción dice qué hubiera usado el bot');
eq(R('__f0.some(function(x){return /haiku/.test(x);})&&__f0.some(function(x){return !x;})'),true,'Haiku forzado en sus vueltas y sin forzar en las del bot');
eq(R('EX_MODELO_FORZADO'),null,'deja el modelo forzado como estaba'); eq(props.EXRN_ESTADO,undefined,'sin estado al terminar');
eq(!!hojas['Examen_bothaiku10_resumen'],true,'deja el resumen de Haiku 10'); eq(hojas['Examen_bothaiku10_resumen'].filas.some(r=>String(r[0])==='N3'),true,'el resumen incluye las charlas de recetas');
eq(/partes completas: R/.test(String(hojas['Examen_bothaiku10_resumen'].filas[0].join('|'))),true,'marca la parte R como completa');
eq(hojas['Examen_recetas_nuevo']===undefined,true,'no toca la hoja del examen de recetas del modelo del bot');
// volver a correr R reemplaza solo sus filas
R('examenBotHaiku10R()'); eq(hojas['Examen_bothaiku10'].filas.length-1,44,'volver a correr R no duplica las filas'); delete props.H10_VUELTAS; delete props.H10_VUELTAS_BOT;
console.log(ok+' ok, '+fa+' fallas (examen de recetas con IA simulada)'); if(fa) process.exitCode=1;
