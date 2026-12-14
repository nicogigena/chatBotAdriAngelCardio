// 1.9.476, casos reales (anonimizados, 14/12). (1) "estoy con bastantes dolores" contaba como queja ("basta") y el bot ofreció pasarla a una persona.
// (2) En "Iniciar gestión" de una receta, el equipo escribió el remedio y la receta arrancó pidiendo "mándeme todo junto: fotos de las cajas".
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'14/12/2026'}};
vm.createContext(ctx); ['Code.gs','Medicamentos.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
const R=s=>vm.runInContext(s,ctx);
const F=t=>R(`FRUSTRA_RE.test(${JSON.stringify(t)})`);
eq(F('Últimamente lo tomaba poco, pero hace unos 10 días que estoy con bastantes dolores y se me está por terminar.'),false,'"bastantes" no es queja');
eq([F('ya basta'),F('Basta, por favor'),F('ufa'),F('uffff otra vez'),F('qué complicado')],[true,true,true,true,true],'las quejas siguen contando');
// (2) los remedios del contexto quedan guardados
R(`rcIA_=function(c,modo,t){ return /flocur/i.test(t)?{items:[{droga:'Flocur Rapid',mg:'',forma:''}]}:{items:[]}; }; logError_=function(){};`);
eq(R(`(function(){ var d={}; recetaPedidaGuardar_({wa_id:'549'},d,'flocur rapid, ya se atendió con la doctora, necesita para dolores de cabeza'); return (d._receta_pedida||{items:[]}).items.map(function(x){return x.droga;}); })()`),['Flocur Rapid'],'el remedio del equipo queda pedido');
console.log('frustra_bastantes: '+ok+' ok, '+fail+' falla(s)');
