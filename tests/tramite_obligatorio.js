// 1.9.542: el trámite es obligatorio en la herramienta de la IA (puede ser vacío). Haiku omite los campos opcionales (CLAUDE.md, sección 8): en
// Examen.gs C1 y C2 entendía "su consulta es de control" y no lo anotaba (10 de 10 con Haiku, 5 de 5 con el modelo del bot).
const fs=require('fs'),vm=require('vm'),path=require('path');
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'&&t[i+1]=='"'){f+='"';i++;}else if(ch=='"')q=false;else f+=ch;}else if(ch=='"')q=true;else if(ch==','){r.push(f);f='';}else if(ch=='\n'){r.push(f.replace(/\r$/,''));rows.push(r);r=[];f='';}else f+=ch;}if(f||r.length){r.push(f);rows.push(r);}return rows;}
const filas=parseCSV(fs.readFileSync(path.join(__dirname,'..','config','tramites.csv'),'utf8').replace(/^\uFEFF/,''));
const hoja={getLastRow:()=>filas.length,getRange:(r,c,n,m)=>({getValues:()=>filas.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+m))})};
let ok=0,fa=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {fa++; console.log('FALLA',m,'\n got',JSON.stringify(a),'\n exp',JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>''}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=s=>vm.runInContext(s,ctx);
R('sheet_=function(){return __h;};'); ctx.__h=hoja;
const t=R('JSON.stringify(toolFicha_(catalogo_()))'); const tool=JSON.parse(t);
eq(tool.input_schema.required.indexOf('tramite')>=0,true,'tramite es obligatorio');
eq(tool.input_schema.properties.tramite.enum[0],'','y puede ser vacío');
eq(/control si ya se atendi/.test(tool.input_schema.properties.tramite.description),true,'la descripción dice qué poner después de si se atendió');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
