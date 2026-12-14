// 1.9.482 (A25 y A28), casos inventados. "3 cuartos a la noche" salía 3 por día (3 cajas por mes) y "una ampolla cada tres meses" salía "1 frasco por mes".
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
const P=t=>R(`rcPorDiaNum_(${JSON.stringify(t)})`);
eq(P('3 cuartos a la noche'),0.75,'3 cuartos');
eq(P('tres cuartos'),0.75,'tres cuartos');
eq(P('un cuarto a la mañana'),0.25,'un cuarto');
eq(P('dos medios'),1,'dos medios');
eq(P('una ampolla cada tres meses'),0.0111,'cada tres meses = 1/90');
eq(P('una cada 2 semanas'),0.0714,'cada 2 semanas');
eq(P('una por mes'),0.0333,'una por mes');
// camino feliz que no cambia
eq([P('1/2 a la noche'),P('una a la mañana y otra a la noche'),P('1 cada 8 horas'),P('día por medio'),P('30 al mes'),P('2')],[0.5,2,3,0.5,1,2],'lo de siempre');
// 3 cuartos con caja de 30: 1 caja por mes (antes 3)
eq(R(`rcCajasMes_({forma:'comprimidos',por_dia:'3 cuartos a la noche',x_caja:'30'})`),'1','3 cuartos x30: 1 caja');
// ampolla cada 3 meses: la IA anotó 1 frasco por mes -> 1 por receta, con la frecuencia
eq(R(`(function(){ var it={droga:'Vitamina D',forma:'ampollas',por_dia:'una ampolla cada tres meses',cajas:'1'}; var f=rcFaltas_(it); return [rcTexto_(it), f.indexOf('cajas')]; })()`),['Vitamina D ampollas, 1 por receta (una ampolla cada tres meses)',-1],'ampolla cada 3 meses');
eq(R(`(function(){ var it={droga:'Prolia',forma:'inyectable',por_dia:'',cajas:'una cada seis meses'}; rcFaltas_(it); return [it.frecuencia,it.cajas]; })()`),['cada seis meses','1'],'cajas con la frecuencia');
// no se puede calcular: queda la frase textual para Natalia
eq(R(`rcTexto_({droga:'Clonazepam',mg:'0,5 mg',forma:'comprimidos',por_dia:'según cómo duerma'})`),'Clonazepam 0,5 mg comprimidos (según cómo duerma)','frase textual');
console.log('receta_frecuencia_cuartos: '+ok+' ok, '+fail+' falla(s)');
