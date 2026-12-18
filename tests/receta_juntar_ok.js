// 1.9.401, caso real (anonimizado): con la lista de remedios ya escrita, "Necesito estas recetas." fue a la charla ("Natalia le va a preparar las recetas",
// sin cerrar la lista) y después el "Ok" recibió otro mensaje que no agregaba nada.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`var __ev=[], __ia={items:[]};
rcIA_=function(){ __ev.push('ia'); return __ia; }; rcConsolidar_=function(){ __ev.push('consolidar'); }; reaccionCortesia_=function(){ __ev.push('👍'); };
botButtons_=function(){ __ev.push('botones'); return true; }; botText_=function(){ __ev.push('texto'); }; rcGuardar_=function(){}; rcFotosTxt_=function(){return '';};
function __paso(t, adjs){ __ev=[]; var st={paso:'juntar',modo:'junto',adjs:adjs,lista:[],cola:[]}; rcEstado_=function(){return st;}; var r=recetaChatPaso_({c:{wa_id:'x',datos:'{}'}}, t, ''); return [r].concat(__ev); }`,ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b); if(A===B)ok++; else {fa++; console.log('FALLA',m,'\n got',A,'\n exp',B);} };
const P=(t,adjs,ia)=>{ ctx.__a=[t,adjs===undefined?[{tipo:'texto',items:[{droga:'Furosemida'}]}]:adjs]; if(ia) vm.runInContext('__ia='+JSON.stringify(ia),ctx); else vm.runInContext('__ia={items:[]}',ctx); return vm.runInContext('__paso(__a[0],__a[1])',ctx); };
eq(P('Necesito estás recetas.'),[true,'ia','consolidar'],'el caso real: es su Listo');
eq(P('Ok'),[true,'👍'],'el ok: reacción, sin mensaje ni IA');
eq(P('Gracias'),[true,'consolidar'],'gracias con la lista armada: es su Listo (1.9.520, caso real del 18/12: quedó abierta sin mail a Natalia)');
eq(P('Ok',[])[1]!=='👍',true,'sin lista todavía: no es cortesía');
eq(P('Losartan 50',undefined,{items:[{droga:'Losartán',mg:'50 mg'}]}),[true,'ia','botones'],'camino de siempre: un remedio más se anota');
eq(P('Necesito estas recetas',[])[1]==='consolidar',false,'sin remedios anotados no cierra');
console.log(ok+' ok, '+fa+' fallas');
