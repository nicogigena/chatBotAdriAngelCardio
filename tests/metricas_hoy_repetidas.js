// metricasHoy entero, con una planilla en memoria: la tabla de preguntas repetidas en la hoja Metricas_hoy.
// 1.9.431: las cantidades (columnas B a E) salían como "0:00" porque las celdas quedaban con formato de hora, como pasaba en Avisos:
// ahora se les pone formato de número después de escribir, solo a la tabla (no al detalle, que en la columna B tiene la hora). Datos inventados.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else { fail++; console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b)); } };
const props={METRICAS_FECHA:'2026-12-04'};
const H=3600000, p2=n=>String(n).padStart(2,'0');
const loc=d=>new Date(d.getTime()-3*H); // hora de Buenos Aires
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,Logger:{log(){}},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,getProperties:()=>props})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>{ const x=loc(d), iso=x.toISOString(); return f==='yyyy-MM-dd'?iso.slice(0,10):f==='HH:mm'?iso.slice(11,16):f==='dd/MM HH:mm'?p2(x.getUTCDate())+'/'+p2(x.getUTCMonth()+1)+' '+iso.slice(11,16):iso.slice(0,16).replace('T',' '); },
  parseDate:s=>new Date(Date.parse(s.replace(' ','T')+':00Z')+3*H)}};
vm.createContext(ctx);
['Code.gs','Metricas.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
const R=s=>vm.runInContext(s,ctx);
const T=(h,m)=>new Date(Date.UTC(2026,11,4,h+3,m)); // las h:m de Buenos Aires del 4 de diciembre
const iD=R('H_CHAT.indexOf("datos")'), chat=(wa,nom)=>{ const r=new Array(R('H_CHAT.length')).fill(''); r[0]=wa; r[iD]=JSON.stringify({identificacion:{nombre_apellido:nom}}); return r; };
const hojas={
 Errores:[['fecha','wa_id','origen','codigo','detalle'],
  [T(9,5),'5491100000001','pregunta_anotado','motivo = dolor de oído','¿Para qué necesita ver al otorrino?'],
  [T(9,5),'5491100000001','pregunta_anotado_frenada','motivo','¿Quién le indicó la derivación?'],
  [T(11,15),'5491100000003','pide_dato_cargado','dni','¿Me indica su DNI?'],
  [T(12,40),'5491100000003','receta_repregunta','Losartán: por_dia','se vuelve a preguntar (vez 2): foto nueva'],
  [T(13,0),'5491100000003','receta_ia_falla','x','y']],
 Chats:[R('H_CHAT')].concat([chat('5491100000001','Ana Prueba'),chat('5491100000003','Carla Ejemplo')]),
};
ctx.__fmt=[]; ctx.__escrito={};
const sh=n=>({getName:()=>n,getLastRow:()=>hojas[n].length,getLastColumn:()=>hojas[n][0].length,getDataRange:()=>({getValues:()=>hojas[n]}),clear(){},setFrozenRows(){},autoResizeColumns(){},
 getRange:(r,c,nr,nc)=>({getValues:()=>hojas[n].slice(r-1,r-1+(nr||1)).map(x=>{ const y=x.slice(c-1,c-1+(nc||1)); while(y.length<(nc||1)) y.push(''); return y; }),
  setValues(v){ ctx.__escrito[n]=v; hojas[n]=v; }, setFontWeight(){}, setNumberFormat(f){ ctx.__fmt.push([n,r,c,nr,nc,f]); }})});
ctx.__ss={getSheetByName:n=>hojas[n]?sh(n):null,getSheets:()=>Object.keys(hojas).map(sh),insertSheet:n=>{ hojas[n]=[['']]; return sh(n); }};
R("ss_=function(){return __ss;}; catalogo_=function(){return {};}; var __ia=0; iaLlamar_=function(){ __ia++; return {causa:'una causa'}; };");
R('metricasHoy()');
const v=ctx.__escrito.Metricas_hoy||[];
const iRep=v.findIndex(r=>/^PREGUNTAS REPETIDAS/.test(r[0])), iDet=v.findIndex(r=>r[0]==='DETALLE DE PREGUNTAS REPETIDAS');
eq([iRep>0,iDet>iRep],[true,true],'la tabla y el detalle están en Metricas_hoy');
const datos=v.slice(iRep+1).findIndex(r=>!/^(ficha|dato ya|receta)/.test(r[0])); // cuántas filas de datos tiene la tabla
eq(datos,3,'tres datos repetidos');
const f=ctx.__fmt.filter(x=>x[0]==='Metricas_hoy');
eq(f.some(x=>x[1]===iRep+1&&x[2]===2&&x[3]===2+datos&&x[4]===4&&x[5]==='0'),true,'formato de número en B a E, del título a la fila del total');
eq(f.every(x=>x[1]+x[3]-1<iDet+1||x[1]>iDet+1+2),true,'el detalle no se toca: su columna B es la hora');
eq(f.length,2,'dos formatos: avisos y preguntas repetidas');
eq(v.slice(iDet+1,iDet+4).map(r=>[r[1],r[2],r[3],r[4],r[6]]),[["'04/12 09:05",'Ana Prueba',"'+5491100000001",'motivo','se frenó'],["'04/12 11:15",'Carla Ejemplo',"'+5491100000003",'ya cargado: dni','sin dato'],["'04/12 12:40",'Carla Ejemplo',"'+5491100000003",'cuántas toma por día','le llegó']],'el detalle, con el nombre de la hoja Chats');
// 1.9.433: METRICAS_IA apagada por defecto: el informe del día no llama a la IA, y la columna G trae lo que dijo el bot
eq(R('__ia'),0,'metricasHoy no gasta en IA si METRICAS_IA no está en si');
eq([v[iRep][6],v[iRep][7],v[iRep].length>8?v[iRep][8]:''],['ejemplos de lo que dijo el bot (hasta 2)','en cuántos mensajes le llegó',''],'ejemplos en lugar de la causa, y los mensajes');
eq(v.find(r=>/^TOTAL: mensajes repetidos/.test(r[0])).slice(3,5),[1,1],'el total de mensajes repetidos que llegaron: 1 (la repregunta de la receta), a 1 paciente');
eq(v.find(r=>r[0]==='ficha / trámite: motivo')[6],'¿Para qué necesita ver al otorrino?','el ejemplo real');
console.log('metricas_hoy_repetidas: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
