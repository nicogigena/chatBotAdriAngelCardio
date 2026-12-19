// Corre examenRecetasNuevo (ExamenRecetasNuevo.gs) con una IA simulada: revisa que el examen funcione y que el bot pase los escenarios
const fs=require('fs'),vm=require('vm');
const store={}, props={EX_FILTRO_RN:'N1,N2,N3,N4,N5,N6,N7,N8,N9,N10'};
let hoja=null;
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:k=>store[k]||null,put:(k,v)=>store[k]=v,remove:k=>delete store[k]})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true;},releaseLock(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'1':f==='dd/MM'?'30/11':'2026-11-30 23:00'}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8')+'\n'+fs.readFileSync(require('path').join(__dirname, '..', 'ExamenRecetasNuevo.gs'),'utf8'),ctx);
vm.runInContext(`
 txt_=function(k){return TXT[k]||k;};
 ss_=function(){ return { getSheetByName:function(){ return __hoja; }, insertSheet:function(){ return __hoja; } }; };
 var __out=null; var __hoja={clear:function(){}, getRange:function(){ return {setValues:function(v){__out=v; return this;}, setFontWeight:function(){return this;}, setWrap:function(){return this;}, setVerticalAlignment:function(){return this;}}; }, setColumnWidth:function(){}};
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
 examenRecetasNuevo();`,ctx);
const out=vm.runInContext('__out',ctx);
const malos=out.filter(r=>r[3]==='NO'||r[5]==='NO'); malos.forEach(r=>console.log('FALLA',r.map(x=>String(x).replace(/\n/g,' / ').slice(0,200)).join(' | ')));
const charlas=out.filter(r=>/^N\d+$/.test(r[0])&&(r[3]==='sí'||r[3]==='NO')); console.log(charlas.filter(r=>r[3]==='sí').length+' ok, '+charlas.filter(r=>r[3]==='NO').length+' fallas (examen nuevo con IA simulada)');
