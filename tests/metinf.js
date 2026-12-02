const fs=require('fs'),vm=require('vm');
const sheets={};
function mkSheet(name,rows){const s={name,rows:rows||[],
 getLastRow(){return this.rows.length},getLastColumn(){return this.rows.reduce((a,r)=>Math.max(a,r.length),0)},
 getRange(r,c,nr,nc){const sh=this;nr=nr||1;nc=nc||1;return{getValues(){const o=[];for(let i=0;i<nr;i++){const row=sh.rows[r-1+i]||[];const x=[];for(let j=0;j<nc;j++)x.push(row[c-1+j]===undefined?'':row[c-1+j]);o.push(x);}return o;},
  setValues(v){v.forEach((row,i)=>{sh.rows[r-1+i]=sh.rows[r-1+i]||[];row.forEach((x,j)=>sh.rows[r-1+i][c-1+j]=x);});return this;},setFontWeight(){return this},setNumberFormat(){return this}}},
 appendRow(r){this.rows.push(r)},clear(){this.rows=[]},setFrozenRows(){},autoResizeColumns(){},deleteRows(a,n){this.rows.splice(a-1,n)},getMaxRows(){return 1000},getMaxColumns(){return 26}};sheets[name]=s;return s;}
const ss={getSheetByName:n=>sheets[n]||null,insertSheet:n=>mkSheet(n)};
const now=Date.now();
const IA=[['ts']];
for(let i=0;i<40;i++){IA.push([now-i*3600e3,'549'+(i%4),1000,100,0.001,'ok','','claude-haiku-4-5','','',0,'conversación','','x']);}
for(let i=0;i<6;i++)IA.push([now-i*3600e3,'5490',1000,100,0.002,'ok','','claude-haiku-4-5','','',0,'sin pregunta','','x']);
for(let i=0;i<3;i++)IA.push([now-i*3600e3,'5491',30000,100,0.09,'ok','','claude-sonnet-4-5','','',30000,'escalado','','x']);
IA.push([now,'5492',1,1,0.01,'ok','','claude-sonnet','','',0,'resumen','','x']);
mkSheet('IA',IA);
const ME=[['h']];
ME.push([now,'f','5490','iaTurno',8000,0,2,'no','ok','mid','insumos','conversación/H + sin pregunta/H',0.003]);
ME.push([now,'f','5491','iaTurno',7000,0,1,'no','ok','mid','receta','conversación/H',0.001]);
ME.push([now,'f','5491','doPost',25000,15000,0,'si','en_cola','x','','',0]);
mkSheet('Metricas',ME);
mkSheet('Errores',[['f'],[new Date(),'549','lock','en cola','x'],[new Date(),'549','lock','en cola','x'],[new Date(),'549','lock','en cola','x']]);
const ctx={console,JSON,Date,Math,Number,String,Object,Array,RegExp,isNaN,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})},
 Utilities:{formatDate:(d)=>new Date(d).toISOString().slice(0,16)},Logger:{log:console.log},SpreadsheetApp:{openById:()=>ss},ScriptApp:{}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Metricas.gs'),'utf8'),ctx);
vm.runInContext("ss_=function(){return __ss;}",Object.assign(ctx,{__ss:ss}));
vm.runInContext('metricasInforme()',ctx);
['Metricas_resumen','Metricas_rol','Metricas_turnos','Metricas_tiempos'].forEach(n=>{console.log('== '+n);sheets[n].rows.slice(0,25).forEach(r=>console.log(r.join(' | ').slice(0,260)));});
