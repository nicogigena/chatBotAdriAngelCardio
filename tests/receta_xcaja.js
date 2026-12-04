// 1.9.405: las unidades por caja salen de la hoja Medicamentos. Antes se preguntaba "cuántas pastillas trae la caja" de cada remedio aunque la hoja
// lo supiera (una paciente sin las cajas: "Ya se lo dije muchas veces"). Una sola presentación: se completa. 2 a 4 (x30 y x60): no se pregunta, Natalia elige.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx);
for (const f of ['Code.gs','Medicamentos.gs']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx);
vm.runInContext(`MED_MEMO=[
 {marca:'Marcainventada',droga:'bisoprolol',concentracion:'2,5 mg',forma:'comprimidos',x_caja:'30'},
 {marca:'Otrainventada',droga:'furosemida',concentracion:'40 mg',forma:'comprimidos',x_caja:'30'},
 {marca:'Otrainventada',droga:'furosemida',concentracion:'40 mg',forma:'comprimidos',x_caja:'60'},
 {marca:'Otrainventada',droga:'furosemida',concentracion:'20 mg',forma:'comprimidos',x_caja:'20'},
 {marca:'Tercerainventada',droga:'losartan',concentracion:'50 mg',forma:'comprimidos',x_caja:''}];`,ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b); if(A===B)ok++; else {fa++; console.log('FALLA',m,'\n got',A,'\n exp',B);} };
const R=(s)=>vm.runInContext(s,ctx);
eq(R(`(function(){var it={droga:'Marcainventada',mg:'2,5 mg'}; medCompletar_(it); return [it.x_caja,!!it.xCat,rcPide_(it,'x_caja')];})()`),['30',true,true],'una sola presentación: se completa');
eq(R(`(function(){var it={droga:'Otrainventada',mg:'40 mg',forma:'comprimidos',por_dia:'1',foto:'si'}; medCompletar_(it); return [it.x_caja||'',it.xOpc,rcPide_(it,'x_caja'),rcFaltas_(it).indexOf('x_caja')];})()`),['',['30','60'],false,-1],'x30 o x60: no se pregunta');
eq(R(`(function(){var it={droga:'Otrainventada',forma:'comprimidos'}; medCompletar_(it); return [it.x_caja||'',it.xOpc||null];})()`),['',null],'sin mg no se adivina la caja');
eq(R(`(function(){var it={droga:'Otrainventada',forma:'comprimidos'}; medCompletar_(it); it.mg='20 mg'; medCompletar_(it); return it.x_caja;})()`),'20','cuando contesta los mg, la caja sale sola');
eq(R(`(function(){var it={droga:'Marcainventada',mg:'2,5 mg',x_caja:'28'}; medCompletar_(it); return it.x_caja;})()`),'28','lo que dijo el paciente o la foto no se pisa');
eq(R(`(function(){var it={droga:'Tercerainventada',mg:'50 mg'}; medCompletar_(it); return [it.x_caja||'',it.xOpc||null];})()`),['',null],'la hoja sin el dato: como antes');
console.log(ok+' ok, '+fa+' fallas');
