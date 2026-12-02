const fs=require('fs'),vm=require('vm');const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
const store={};let reads=0;
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,setProperty:()=>{}})},
 CacheService:{getScriptCache:()=>({get:k=>store[k]??null,put:(k,v)=>{if(v.length>100000)throw Error('grande');store[k]=v;},
   getAll:ks=>{const o={};ks.forEach(k=>{if(k in store)o[k]=store[k];});return o;},putAll:o=>{for(const k in o){if(o[k].length>100000)throw Error('grande');store[k]=o[k];}}})},
 Utilities:{formatDate:()=>'26'}};
vm.createContext(ctx);vm.runInContext(code,ctx);
const vals=[['Nro. de Beneficio','Grado de Parentesco','Apellido y Nombre','Tipo Documento','Nro. Documento','Fecha de Nacimiento','Modulos']];
for(let i=0;i<1500;i++)vals.push([String(100000000000+i*7),'00','APELLIDOLARGO NOMBRE SEGUNDO '+i+'          ','DNI','0'+(4000000+i),'01/02/1940',1]);
ctx.__vals=vals;
vm.runInContext(`sheet_=function(){return{getLastRow:function(){return __vals.length},getLastColumn:function(){return 7},getRange:function(){__reads();return{getValues:function(){return __vals}}}}}`,ctx);
ctx.__reads=()=>reads++;
const a=vm.runInContext('Object.keys(padron_()).length',ctx), b=vm.runInContext('Object.keys(padron_()).length',ctx);
console.log(a,b,'lecturas de la hoja:',reads,'partes:',store[Object.keys(store).find(k=>k.endsWith('_n'))]);
