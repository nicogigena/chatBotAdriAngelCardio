const fs=require('fs'),vm=require('vm');const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},Utilities:{formatDate:()=>'t'}};
vm.createContext(ctx);vm.runInContext(code,ctx);
ctx.rows=[['h','n','f','a'],['549','Juana Juanez','04/03/1943','157971321177'],['549','Juana Juanez','04/03/1943',''],['549','Otra Persona','','']];
vm.runInContext(`sheet_=function(){return{getLastRow:function(){return rows.length},getRange:function(r,c,nr,nc){return{getValues:function(){return rows.slice(r-1,r-1+nr).map(function(x){return x.slice(0,nc)})},setValues:function(v){rows[r-1]=v[0];return this},setBackground:function(){},setFontWeight:function(){}}},deleteRow:function(r){rows.splice(r-1,1)},getLastColumn:function(){return 12},appendRow:function(f){rows.push(f)}}};
guardarPaciente_({wa_id:'549'},{nombre_apellido:'Juana Juanez',nro_afiliado:'157971321177',par:'00'});`,ctx);
console.log(ctx.rows.length===3 && ctx.rows[1][4]==='00' && ctx.rows[2][1]==='Otra Persona' ? 'pacientes: ok' : 'FALLA '+JSON.stringify(ctx.rows));
