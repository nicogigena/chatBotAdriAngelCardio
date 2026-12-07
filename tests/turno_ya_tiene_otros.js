// 1.9.420, caso real (anonimizado): pidió derivaciones (neumonología, otorrino, oftalmología) y un turno con un clínico; en el turno avisó
// "Ya tengo turno con la dra Angel para el 17 de diciembre / Quiero turno para los otros medicos". El "quiero turno" frenaba el aviso y la IA
// preguntó "¿qué especialidad necesita?" con las derivaciones ya mandadas.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`var __txt=[]; botText_=function(c,t){__txt.push(t);}; logError_=function(){}; faltantes_=function(){return [{tramite:'control',f:{campo:'modalidad',tramo:'turno'}}];}; txt_=function(k){return TXT[k]||k;};
function __av(msg, pedidos){ __txt=[]; var c={wa_id:'x',tramite:'control',sesion_ts:'1',pendientes:'',datos:JSON.stringify({_pedidos:pedidos||[]})}; var r=avisoTurnoEnCurso_({c:c},{},[{role:'assistant',content:'¿Virtual o presencial?'},{role:'user',content:msg}]); return [r,c.tramite,__txt[0]||'']; }`,ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b); if(A===B)ok++; else {fa++; console.log('FALLA',m,'\n got',A,'\n exp',B);} };
const A=(m,p)=>{ ctx.__a=[m,p]; return vm.runInContext('__av(__a[0],__a[1])',ctx); };
const DER=[{t:'derivacion_especialista',ts:Date.now()-600000}];
let r=A('Ya tengo turno con la dra Angel para el 17 de diciembre \nQuiero turno para los otros medicos',DER);
eq([r[0],r[1]],[true,''],'el caso real: no pide otro turno');
eq(/no le pido otro turno/.test(r[2]) && /derivación a especialista\) ya está enviado/.test(r[2]),true,'en el mismo mensaje: lo otro ya está enviado');
eq(A('Ya tengo turno el 17',[])[2].indexOf('ya está enviado'),-1,'sin otros pedidos: solo el aviso');
eq(A('Ya tengo turno pero quiero cambiarlo',DER)[0],false,'quiere cambiar este turno: sigue con el turno');
eq(A('Necesito turno',DER)[0],false,'pide turno: sigue');
console.log(ok+' ok, '+fa+' fallas');
