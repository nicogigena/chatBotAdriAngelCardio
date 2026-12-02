// Lecturas livianas: historial desde el inicio de la charla, vuelta de chats sin la columna datos, métricas desde la fecha
const fs=require('fs'),vm=require('vm');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const props={};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty(k,v){props[k]=v;}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:()=>'2026-11-30 10:00'}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Metricas.gs'),'utf8'),ctx);
// hoja falsa: cuenta las celdas leídas
function hoja(filas){ const h={filas, leidas:0, llamadas:0,
  getLastRow(){return filas.length+1;}, getLastColumn(){return filas[0]?filas[0].length:1;},
  getRange(r,c,nr,nc){ if(nr<1) throw new Error('getRange con 0 filas'); const self=this; return {getValues(){ self.llamadas++; self.leidas+=nr*nc; return filas.slice(r-2,r-2+nr).map(f=>f.slice(c-1,c-1+nc)); }}; } }; return h; }
// Mensajes: 5000 filas viejas y una charla de 30 mensajes al final
const base=Date.UTC(2026,10,1); const filas=[];
for(let i=0;i<5000;i++) filas.push([base+i*60000,'54911'+(i%50),i%2?'out':'in','bot','text','viejo '+i,'id'+i,'read','', '', '', '', '', '', '']);
const ini=base+5000*60000+3600000;
for(let i=0;i<30;i++) filas.push([ini+i*30000, i%3===0?'549999':'54911'+i, i%2?'out':'in', i%2?'bot':'paciente','text','charla '+i,'c'+i,'read','','','','','','','']);
const sh=hoja(filas); ctx.__sh=sh;
vm.runInContext(`sheet_=function(){return __sh;}; txt_=function(k){return TXT[k]||k;};`,ctx);
const msgs=vm.runInContext(`iaHistorial_('549999', ${ini-5000}, 80)`,ctx);
eq(msgs.map(m=>m.content).join('|'),'charla 0|charla 3|charla 6|charla 9|charla 12|charla 15|charla 18|charla 21|charla 24|charla 27','el historial de la charla, igual que antes');
eq(sh.leidas<1000,true,'lee menos de 1000 celdas ('+sh.leidas+'; antes 36000)');
// lo mismo sin "desde": las últimas 6000 filas, como antes
sh.leidas=0; const todo=vm.runInContext(`iaHistorial_('549999', 0, 80)`,ctx);
eq(todo.length>0 && sh.leidas===5030*6,true,'sin desde: como antes');
// la charla empezó hace 900 filas (más de una tanda): la encuentra igual
const f2=[]; for(let i=0;i<3000;i++) f2.push([base+i*1000,'x','in','p','text','t'+i]);
const sh2=hoja(f2); ctx.__sh2=sh2;
eq(vm.runInContext(`filaDesde_(__sh2, ${f2.length+1}, ${base+2100*1000})`,ctx),2102,'varias tandas: la fila justa');
eq(vm.runInContext(`filaDesde_(__sh2, ${f2.length+1}, ${base+999999*1000})`,ctx),f2.length+2,'nada desde esa hora: ninguna fila');
eq(vm.runInContext(`filaDesde_(__sh2, ${f2.length+1}, ${base-5})`,ctx),2,'desde antes de todo: la primera');
vm.runInContext(`sheet_=function(){return __sh2;};`,ctx);
eq(vm.runInContext(`iaHistorial_('x', ${base+999999*1000}, 10).length`,ctx),0,'charla sin mensajes todavía: vacío, sin error');
// vuelta de chats sin la columna datos
const H=vm.runInContext('H_CHAT',ctx); const iD=H.indexOf('datos');
const chats=[]; for(let i=0;i<3;i++){ const r=H.map(k=>k==='wa_id'?'54'+i:k==='datos'?'{"grande":"'+'x'.repeat(5000)+'"}':k==='estado'?'bot':''); chats.push(r); }
const sh3=hoja(chats); ctx.__sh3=sh3;
const liv=vm.runInContext(`chatsLivianos_(__sh3, 4)`,ctx);
eq([liv.length, liv[0].length, liv[0][iD], liv[2][0], liv[0][H.indexOf('estado')], liv[0][H.length-1]],[3,H.length,'','542','bot',''],'misma forma, datos vacío');
eq(sh3.leidas,3*(H.length-1),'no lee la columna datos');
// métricas: solo desde la fecha
const sh4=hoja(filas); ctx.__ss={getSheetByName:()=>sh4};
const r=vm.runInContext(`metLeer_(__ss,'Mensajes',15,function(r){return Number(r[0])>=${ini};},${ini})`,ctx);
eq(r.length,30,'métricas: las filas desde la fecha');
eq(sh4.leidas<5030+30*15+1,true,'métricas: lee la hora y después solo lo nuevo ('+sh4.leidas+'; antes '+5030*15+')');
console.log(ok+' ok, '+fail+' fallas');
