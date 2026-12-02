// Caso real (anonimizado): un familiar pidió turno presencial, el bot le dijo que Pablo se lo asigna, y quedaban en la cola "control" y "receta".
// 1) Su "De acuerdo" se contestó con texto (cobrado) porque había pendientes: ahora se reacciona si el bot no preguntaba nada.
// 2) El bot le ofreció "el turno de control" aunque era el mismo turno: un turno pedido saca al otro tipo de la cola.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},Utilities:{formatDate:()=>'2026-12-02 12:00:00'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=x=>vm.runInContext(x,ctx);
R(`prop_=function(){return '';};`);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
const cort=(pend,nota,bot)=>R(`cortesiaSinRespuesta_({tramite:'',pendientes:${JSON.stringify(JSON.stringify(pend))},nota:'${nota}',datos:'{}'},[{role:'assistant',content:${JSON.stringify(bot)}},{role:'user',content:'De acuerdo'}])`);
eq(cort(['receta'],'cerrado:primera_vez','Listo, Pablo le va a asignar el turno y le avisa.'),true,'"De acuerdo" con pendientes y sin pregunta: se reacciona');
eq(cort(['receta'],'cerrado:primera_vez','¿Seguimos con la receta?'),false,'si el bot ofreció seguir, "De acuerdo" es un sí');
eq(cort([],'cerrado:primera_vez','¿Seguimos con la receta?'),true,'camino viejo: sin pendientes y cerrado, se reacciona');
// colaPedidos_: con un turno en curso, el otro tipo no entra a la cola
const cola=(c,r,d)=>{ const x=R(`(function(){var c=${JSON.stringify(c)};colaPedidos_(c,${JSON.stringify(d||{})},{primera_vez:{},control:{},receta:{}},${JSON.stringify(r)});return c.pendientes;})()`); return x?JSON.parse(x):[]; };
eq(cola({tramite:'primera_vez',pendientes:'',datos:'{}'},{tramite:'primera_vez',pedidos:['primera_vez','control','receta']}),['receta'],'con primera vez en curso, control no queda pendiente');
eq(cola({tramite:'',pendientes:'["control","receta"]',datos:'{}'},{tramite:'receta',pedidos:[]},{_pedidos:[{t:'primera_vez',ts:Date.now()}]}),[],'turno ya pedido hoy: se saca control de la cola');
eq(cola({tramite:'receta',pendientes:'',datos:'{}'},{tramite:'receta',pedidos:['receta','control']}),['control'],'sin turno pedido, control sigue en la cola');
console.log(ok+' ok, '+f+' fallas');
