const fs=require('fs'),vm=require('vm');
const H=3600000, now=Date.now();
const fmt=ts=>{const d=new Date(ts-3*H);return d.toISOString().slice(0,16).replace('T',' ');};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,Logger:{log:x=>console.log(x)},PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},
 Utilities:{formatDate:(d)=>fmt(d.getTime()),parseDate:(s)=>new Date(Date.parse(s.replace(' ','T')+':00Z')+3*H)}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8')+'\n'+fs.readFileSync(require('path').join(__dirname, '..', 'Metricas.gs'),'utf8'),ctx);
const M=[['ts','wa_id','dir','autor','tipo','texto','msg_id','estado','media_id','fecha','tramite','etapa','test','origen','n_turno']];
let nn=0; const out=(ts,wa,autor,tipo,tr,et,test)=>{ nn=(et==='partido'||et==='urg')?nn+1:1; M.push([ts,wa,'out',autor,tipo,'x','id','sent','','',tr||'',et||'',test?'si':'',et==='partido'?'pasoIA_ < iaTurno_':(et==='urg'?'avisoUrgencia_ < onInbound_':'pasoIA_ < iaTurno_'),et?nn:'']); };
// receta: 8 mensajes del bot + 1 del equipo
for(let i=0;i<8;i++) out(now-5*H+i*60000,'5491','bot','text','receta',i==3?'partido':'charla');
out(now-4*H,'5491','equipo','text','receta','equipo');
// derivación del mismo chat, después: 5 mensajes
for(let i=0;i<5;i++) out(now-2*H+i*60000,'5491','bot','text','derivacion_especialista',i==2?'urg':'charla');
// otra receta, viejo (sin etapa), 10 mensajes + una plantilla
for(let i=0;i<10;i++) out(now-30*H+i*60000,'5492','bot','text','','');
out(now-31*H,'5492','bot','template','','');
// prueba
for(let i=0;i<4;i++) out(now-H,'5493','bot','text','receta','charla',true);
M.push([now-H,'5493','in','paciente','text','hola','','','','','','','']);
const SR=[['fecha','estado','wa_id'],[fmt(now-5*H+8*60000),'nueva','5491'],[fmt(now-29*H),'nueva','5492'],[fmt(now-H),'test','5493']];
const SD=[['fecha','estado','wa_id'],[fmt(now-2*H+5*60000),'nueva','5491']];
const hojas={Mensajes:M,S_receta:SR,S_derivacion_especialista:SD}; let escrito=null;
const sh=(n,rows)=>({getName:()=>n,getLastRow:()=>rows.length,getLastColumn:()=>rows[0].length,getDataRange:()=>({getValues:()=>rows}),getRange:(r,c,nr,nc)=>({getValues:()=>rows.slice(r-1,r-1+nr).map(x=>x.slice(c-1,c-1+nc))})});
ctx.__ss={getSheetByName:n=>hojas[n]?sh(n,hojas[n]):null,getSheets:()=>Object.keys(hojas).map(n=>sh(n,hojas[n]))};
ctx.__w=(ss,n,f)=>{escrito=f;};
vm.runInContext("ss_=function(){return __ss;}; metEscribir_=function(ss,n,f){__w(ss,n,f);}; catalogo_=function(){return {receta:{etiqueta:'receta'},derivacion_especialista:{etiqueta:'derivación a especialista'}};};",ctx);
vm.runInContext("metricasMensajes()",ctx);
escrito.forEach(r=>console.log(r.join(' | ')));
