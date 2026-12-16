const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
// 1.9.515 (caso real del 16/12, datos inventados): escribió "ATORVASTATINA 50 Mg - LOSARTAN 50 Mg - CLOPIDOGREL 75 Mg - METFORMINA 1000. -
// ASPIRINETA - TIRAS PARA MEDIR LA GLUCOSA - INSULINA" y mandó la foto de la insulina. El lector devolvió los remedios con otra_cosa (por las tiras)
// y se tiraron todos: la lista salió solo con la insulina, y como "jarabe" ("suspensión inyectable").
R(`txt_=function(k){return k;}; var __out=[]; botButtons_=function(ctx,t){__out.push(t);}; botText_=function(ctx,t){__out.push(t);}; rcGuardar_=function(c,st){ c._st=st; }; rcAvisarFotos_=function(){};
 var __ia=null; rcIA_=function(){ return __ia; }; rcEstado_=function(c){ return c._st; }; rcConsolidar_=function(ctx,st){ __out.push('CONSOLIDAR'); };`);
const texto='ATORVASTATINA 50 Mg - LOSARTAN 50 Mg - CLOPIDOGREL 75 Mg - METFORMINA 1000. - ASPIRINETA - TIRAS PARA MEDIR LA GLUCOSA - INSULINA';
const correr=(ia)=>R(`(function(){ __out=[]; LOG.length=0; __ia=${JSON.stringify(ia)}; var c={wa_id:'1',tramite:'receta',datos:'{}',_st:{lista:[],cola:[],paso:'juntar',adjs:[{m:'f1',tipo:'caja',items:[{droga:'Humulin N (insulina humana isofana)',mg:'100 UI/mL',forma:'inyectable',x_caja:'5'}]}],fotos:['f1'],nuevas:[]}}; var x=recetaChatPaso_({c:c},${JSON.stringify(texto)},''); var st=c._st; return {x:x, n:(st.adjs||[]).reduce(function(a,b){return a+b.items.length;},0), notas:st.notas||[], log:LOG.map(function(l){return l[0];})}; })()`);
const items=[{droga:'Atorvastatina',mg:'50 mg'},{droga:'Losartán',mg:'50 mg'},{droga:'Clopidogrel',mg:'75 mg'},{droga:'Metformina',mg:'1000 mg'},{droga:'Aspirineta'},{droga:'Insulina'}];
const r1=correr({items:items,otra_cosa:true,termino:false});
eq(r1.x,true,'lo maneja la receta, no se va a la charla');
eq(r1.n>=6,true,'los remedios escritos quedan anotados junto con la foto: '+r1.n);
eq(r1.notas.some(n=>/TIRAS PARA MEDIR LA GLUCOSA/.test(n)),true,'las tiras van como nota a Natalia: '+JSON.stringify(r1.notas));
eq(r1.log.indexOf('receta_lista_otra_cosa')>=0,true,'registro receta_lista_otra_cosa');
// camino feliz: una pregunta sin remedios sigue yendo a la charla
const r2=R(`(function(){ __ia={items:[],otra_cosa:true}; var c={wa_id:'1',tramite:'receta',datos:'{}',_st:{lista:[],cola:[],paso:'juntar',adjs:[{m:'f1',tipo:'caja',items:[{droga:'Losartán',mg:'50 mg'}]}],fotos:['f1'],nuevas:[]}}; return recetaChatPaso_({c:c},'¿Cuánto tarda?',''); })()`);
eq(r2,false,'una pregunta sin remedios va a la charla');
// la insulina no es jarabe
eq(R(`rcValor_('forma','suspensión inyectable',{})`),'inyectable','"suspensión inyectable" es inyectable');
eq(R(`rcValor_('forma','suspensión oral',{})`),'jarabe','"suspensión oral" sigue siendo jarabe');
eq(R(`rcLimpio_({droga:'Humulin N (insulina humana isofana)',mg:'100 UI/mL',forma:'jarabe'}).forma`),'inyectable','una insulina leída como jarabe queda inyectable');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
