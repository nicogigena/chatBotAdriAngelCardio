// Recetas: pedido de varios meses y "gracias" con la lista abierta (1.9.419)
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`var __ev=[], __ia={items:[]};
rcIA_=function(){ __ev.push('ia'); return __ia; }; rcConsolidar_=function(){ __ev.push('consolidar'); }; reaccionCortesia_=function(){ __ev.push('👍'); };
botButtons_=function(){ __ev.push('botones'); return true; }; botText_=function(){ __ev.push('texto'); }; rcGuardar_=function(){}; rcFotosTxt_=function(){return '';};
var __st=null; function __paso(t, adjs, nuevas){ __ev=[]; var st=__st={paso:'juntar',modo:'junto',adjs:adjs,lista:[],cola:[],nuevas:nuevas||[]}; rcEstado_=function(){return st;}; var r=recetaChatPaso_({c:{wa_id:'x',datos:'{}'}}, t, ''); return [r].concat(__ev); }`,ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b); if(A===B)ok++; else {fa++; console.log('FALLA',m,'\n got',A,'\n exp',B);} };
const FOTO=[{m:'f1',tipo:'caja',items:[{droga:'Losartán',mg:'50 mg'}]}];
const P=(t,adjs,ia,nuevas)=>{ ctx.__a=[t,adjs,nuevas]; vm.runInContext('__ia='+JSON.stringify(ia||{items:[]}),ctx); return vm.runInContext('__paso(__a[0],__a[1],__a[2])',ctx); };
const notas=()=>vm.runInContext('JSON.stringify(__st.notas||[])',ctx);
// 1.9.419, caso real (anonimizado): mandó la foto de la caja y un audio "necesito que me hagas las recetas como me hizo la Dra. para varios meses";
// la charla contestó "Natalia lo tendrá en cuenta" sin cerrar la lista, el "Muchísimas gracias" recibió 👍 y el mail a Natalia no salió nunca
eq(P('Necesito que me hagas las recetas como me hizo la Dra. Angel para varios meses, así cuando se acabe una receta ya tengo la otra pendiente',FOTO,{items:[],otra_cosa:true},['📦 Losartán 50 mg.']),[true,'ia','consolidar'],'el audio: arma la lista');
eq(/varios meses/.test(notas()),true,'el pedido de varios meses va como nota a Natalia');
eq(P('Me las podés hacer por 3 meses?',FOTO,{items:[],otra_cosa:true}),[true,'ia','consolidar'],'por 3 meses: lo mismo');
eq(P('Muchísimas gracias',FOTO,null,['📦 Losartán 50 mg.']),[true,'consolidar'],'gracias con fotos sin contestar: cierra la lista, no 👍');
eq(P('Gracias',FOTO,null,[]),[true,'consolidar'],'gracias con todo contestado: cierra la lista (1.9.520)'); eq(P('Ok',FOTO,null,[]),[true,'👍'],'un ok suelto con todo contestado: 👍 como antes');
eq(P('Por varios meses',[],{items:[],otra_cosa:true})[1]==='consolidar',false,'sin nada mandado todavía: no cierra');
eq(P('Tengo una consulta sobre el turno',FOTO,{items:[],otra_cosa:true}),[false,'ia'],'otro tema de verdad: a la charla');
console.log(ok+' ok, '+fa+' fallas');
