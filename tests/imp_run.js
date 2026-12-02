const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8')+'\n'+fs.readFileSync(require('path').join(__dirname, '..', 'Importar.gs'),'utf8');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,JSON.stringify(a),JSON.stringify(b));} };
function hoja(nombre,datos){ let d=datos.map(r=>r.slice()); return { _n:nombre, getLastRow:()=>d.length, getDataRange:()=>({getValues:()=>d.map(r=>r.slice()),getDisplayValues:()=>d.map(r=>r.map(String))}),
  clear(){d=[]}, getRange(r,c,nr,nc){ return {setValues(v){ v.forEach((row,i)=>{ d[r-1+i]=d[r-1+i]||[]; row.forEach((x,j)=>d[r-1+i][c-1+j]=x); }); return this;}, setFontWeight(){return this}, setNumberFormat(){return this}, setBackground(){return this}, setNote(){return this}, setBackgrounds(){return this}, setNotes(){return this}, getValues:()=>d.slice(r-1,r-1+nr)}; },
  setFrozenRows(){}, getMaxColumns:()=>200, getMaxRows:()=>2000, insertRows(){}, deleteRows(){}, autoResizeColumns(){}, getLastColumn:()=>Math.max(...d.map(r=>r.length)), get datos(){return d} }; }
const sheets={};
sheets.Fichas_form=hoja('Fichas_form',[['Marca temporal','Nombre y apellido','N° de afiliado PAMI (beneficio)','DNI','Fecha de nacimiento'],['7/7/2026 16:29:21','Ana Pérez','157971321177/00','12345678','01/02/1950'],['8/7/2026 10:00:00','Luis Gómez','12-3','22333444','03/04/1945'],['8/7/2026 11:00:00','Pedro Ruiz','99','55666777','03/04/1945']]);
sheets.Fichas=hoja('Fichas',[['nro_afiliado','par','nombre_apellido','peso','telefonos'],['157971321177','00','Ana Pérez','70 kg','5491100000000'],['140000000000','00','Bot Creado','80 kg','5491199999999']]);
const ss={getSheetByName:n=>sheets[n]||null, insertSheet:n=>(sheets[n]=hoja(n,[])), getUrl:()=>'x', toast(){}};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>null,setProperty(){}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>'2026-11-27'}, Logger:{log(){}}, SpreadsheetApp:{getUi:()=>{throw 1}}};
vm.createContext(ctx); vm.runInContext(code,ctx);
ctx.__ss=ss; vm.runInContext(`ss_=function(){return __ss;}; padron_=function(){return {'157971321177':[{par:'00',dni:'12345678',nombre:'PEREZ ANA',nac:'01/02/1950'}],'160000000001':[{par:'00',dni:'22333444',nombre:'GOMEZ LUIS ALBERTO',nac:'03/04/1945'}],'160000000002':[{par:'00',dni:'55666777',nombre:'LOPEZ MARIA',nac:'09/09/1939'}]};}; catalogo_=function(){return {}};`,ctx);
try { vm.runInContext('importarFichas()',ctx); } catch(e){ console.log('error', e && e.message || e); }
const d=sheets.Fichas.datos, h=d[0];
const fila=n=>d.find(r=>r[h.indexOf('nombre_apellido')]===n)||[];
eq(h.indexOf('telefonos')>=0,true,'columna telefonos'); eq(fila('Ana Pérez')[h.indexOf('telefonos')],'5491100000000','telefonos de Ana conservado');
eq(fila('Ana Pérez')[h.indexOf('peso')],'70 kg','peso que completó el bot conservado');
eq(fila('Bot Creado')[h.indexOf('telefonos')],'5491199999999','ficha armada por el bot conservada');
eq(fila('Luis Gómez')[h.indexOf('nro_afiliado')],'160000000001','afiliado por DNI'); eq((sheets.Revisar&&sheets.Revisar.datos.length)||0,2,'Pedro (DNI de otra persona) a Revisar'); eq(d.length,4,'filas');
console.log(ok+' ok, '+fail+' fallas');
