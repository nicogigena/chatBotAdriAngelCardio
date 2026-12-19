const fs=require('fs'),vm=require('vm');
let written=null;
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:()=>'28/11/2026 11:00'}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8')+'\n'+fs.readFileSync(require('path').join(__dirname, '..', 'ExamenRecetasNuevo.gs'),'utf8'),ctx);
ctx.__w=(v)=>{written=v;};
vm.runInContext(`
 iaLlamar_=function(wa,m,sis,tools,msgs){ var u=String(msgs[0].content); var mm=u.match(/Mensaje del paciente:\\s*"?([^"\\n]*)/i); var t=(mm?mm[1]:u).toLowerCase();
   var it={}; if(/basartan/.test(t)) it={droga:'Basartan',nombre_real:'Valsartán',formas:['pastillas']};
   else if(/enalapril por d/.test(t)) return {items:[{droga:'Enalapril',mg:'10 mg',forma:'comprimidos',x_caja:'30',por_dia:'1'}]};
   else if(/amlodipina, enalapril/.test(t)) return {items:[{droga:'Amlodipina'},{droga:'Enalapril'},{droga:'Aspirina'}]};
   else if(/losartan de 50/.test(t)) it={droga:'Losartán',mg:'50',por_dia:'1',formas:['pastillas']};
   else if(/aspirina/.test(t)) it={droga:'Aspirina',forma:'comprimidos'}; else if(/valsartan/.test(t)) it={droga:'Valsartán',forma:'gotas'};
   else return {};
   return {items:[it]}; };
 txt_=function(k){return TXT[k]||k;};
 ss_=function(){ return {getSheetByName:function(){return null;}, insertSheet:function(){ return {clear:function(){}, getRange:function(){ return {setValues:function(v){__w(v);}, setFontWeight:function(){return this;}, setWrap:function(){return this;}, setVerticalAlignment:function(){return this;}}; }, setColumnWidth:function(){}}; }}; };
`,ctx);
vm.runInContext('examenRecetasNuevo()',ctx);
written.slice(0,20).forEach(r=>console.log(r.slice(0,4).join(' | ')));
console.log('---'); written.filter(r=>r[5]==='NO').forEach(r=>console.log(r[0],r[2],r[3],'=>',String(r[4]).slice(0,150).replace(/\n/g,' / '),'||',r[6]));
