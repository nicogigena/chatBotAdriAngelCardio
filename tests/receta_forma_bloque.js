// 1.9.512, caso real del 16/12 (datos inventados): la indicación decía "pantoprazol 40 mg, 1 por día" y quedó inyectable; el bloque preguntó "De cada uno: de cuántos ml es el frasco" (9 pastillas) y tres veces "cuántas ampollas usa por mes" aunque el paciente dijo cápsulas.
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R(`txt_=function(k){return TXT[k]||k;}; botButtons_=function(){}; botText_=function(){}; rcGuardar_=function(){};`);
// 1) "De cada uno" con 9 pastillas y un inyectable: la frase es de pastillas
const blq=R(`(function(){ var its=[]; ['Clopidogrel','Furosemida','Espironolactona','Enalapril','Atorvastatina','Dapagliflozina','Metformina','Aspirina','Isosorbide'].forEach(function(d){ its.push({droga:d,mg:'10 mg',forma:'comprimidos',por_dia:'1',indico:'La Dra. Angel'}); });
  its.push({droga:'Pantoprazol',mg:'40 mg',forma:'inyectable',por_dia:'1',indico:'La Dra. Angel'});
  var st={cola:its,cortoN:1}; var f=its.map(function(it,i){ return i<9?['x_caja']:['cajas']; }); return rcPreguntaCorta_(st,f,false); })()`);
eq(/De cada uno: cuántas pastillas trae la caja/.test(blq),true,'la línea común habla de pastillas: '+(blq.match(/De cada uno[^\n]*/)||[''])[0]);
eq(/De cada uno: de cuántos ml/.test(blq),false,'no dice "de cuántos ml es el frasco" para las pastillas');
// 2) cambio de forma contestando el bloque
const F=(tx,cola)=>R(`(function(){ var st={cola:${JSON.stringify(cola)}}; LOG.length=0; var p=rcFormaBloque_({wa_id:'1'},st,${JSON.stringify(tx)}); return [p, st.cola.map(function(x){return x.forma;}), LOG.map(function(x){return x[0];})]; })()`);
const cola=[{droga:'Pantoprazol',mg:'40 mg',forma:'inyectable',por_dia:'1',cajas:'30',cajas_auto:true},{droga:'Atorvastatina',mg:'80 mg',forma:'comprimidos',por_dia:'1'}];
let f=F('pantoprazol 40 mg por dia en capsula no inyectable, atorvastatín 80 mg creo que viene de 20mg necesito 4 por dia',cola);
eq([f[0],f[1]],['Listo, cambié Pantoprazol a cápsulas.',['cápsulas','comprimidos']],'el caso real: pasa a cápsulas');
eq(f[2],['receta_forma'],'registro receta_forma');
f=F('comprimidos',cola); eq(f[1][0],'comprimidos','"comprimidos" solo, con un único inyectable en la lista');
f=F('pantoprazol en comprimidos no ampollas',cola); eq(f[1][0],'comprimidos','"en comprimidos no ampollas"');
f=F('no uso ampollas',cola); eq([f[0],f[1][0]],['','inyectable'],'"no uso ampollas" sin decir qué es: no se adivina');
f=F('cero por mes',cola); eq(f[0],'','camino feliz: sin forma, nada');
f=F('el pantoprazol es inyectable',[{droga:'Pantoprazol',mg:'40 mg',forma:'inyectable'}]); eq(f[0],'','ya es esa forma: nada');
// 3) la forma inyectable que no dijo nadie se saca al juntar la lista
R(`medResolver_=function(){}; medCompletar_=function(it){ if(/pantoprazol/i.test(it.droga) && !it.forma) it.forma='inyectable'; }; rcPresentaciones_=function(){}; rcRevisarRepetidos_=function(){}; var __st=null; rcSeguir_=function(ctx,st){ __st=st; };`);
const cons=(fo)=>R(`(function(){ var st={adjs:[{tipo:'indicacion',m:'',items:[{droga:'Pantoprazol',mg:'40 mg',por_dia:'1'${fo}}]}],lista:[],cola:[],paso:'juntar'}; __st=null; LOG.length=0; rcConsolidar_({c:{wa_id:'1',datos:'{}'}},st); var s=__st||st; return [(s.cola||[]).concat(s.lista||[]).map(function(x){return x.forma||'';}), LOG.map(function(x){return x[0];})]; })()`);
let k=cons('');
eq(k[0],[''],'la forma inyectable inferida se saca: '+JSON.stringify(k));
eq(k[1].indexOf('receta_forma_inferida')>=0,true,'registro receta_forma_inferida');
k=cons(",forma:'ampollas'");
eq(k[0],['ampollas'],'camino feliz: si la indicación dice ampollas, queda');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
