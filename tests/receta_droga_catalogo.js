// 1.9.451 (A13), casos reales anonimizados: la lectura de la caja dejaba la droga como venía ("clorhidrato de donepecilo" por donepezilo,
// "atorvastatin ezetimibe" por atorvastatina + ezetimibe). Ahora se escribe como en la hoja Medicamentos; si no está, queda la de la caja "a confirmar".
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:()=>'2026-12-09 10:00'}};
vm.createContext(ctx);
['Code.gs','Medicamentos.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
ctx.__tabla=[{marca:'Eranz',droga:'DONEPEZILO',concentracion:'10 mg'},{marca:'Lipitor',droga:'ATORVASTATINA'},{marca:'Zetia',droga:'EZETIMIBE'},
 {marca:'Vytorin',droga:'ATORVASTATINA + EZETIMIBE',concentracion:'10/10 mg'},{marca:'Lotrial',droga:'ENALAPRIL MALEATO'},{marca:'Deltisona',droga:'PREDNISONA'},{marca:'Atenolol',droga:'ATENOLOL'}];
vm.runInContext("medTabla_=function(){return __tabla;}; MED_DROGAS=null; medAnotar_=function(){}; logError_=function(){};",ctx);
const R=c=>vm.runInContext(c,ctx);
const leer=l=>R("rcFotoTexto_("+JSON.stringify(l)+")")[0];
let it=leer('Eranz | clorhidrato de donepecilo | 10 mg | comprimidos | 28');
eq([it.droga,it.principio,!!it.drogaConf],['Eranz (donepezilo)','donepezilo',false],'"clorhidrato de donepecilo" queda donepezilo, como en la hoja');
it=leer('Vytorin | atorvastatin ezetimibe | 10/10 mg | comprimidos | 30');
eq([it.droga,!!it.drogaConf],['Vytorin (atorvastatina + ezetimibe)',false],'"atorvastatin ezetimibe" queda atorvastatina + ezetimibe');
it=leer('Lotrial | enalapril | 10 mg | comprimidos | 30');
eq([it.droga,!!it.drogaConf],['Lotrial (enalapril maleato)',false],'la misma droga sin la sal: toma la grafía de la hoja');
it=leer('Deltisona | prednisona | 20 mg | comprimidos | 20');
eq(it.droga,'Deltisona (prednisona)','camino de siempre: la droga exacta no cambia');
it=leer('Xilomax | zorbitrexano | 5 mg | comprimidos | 30');
eq([it.droga,it.drogaConf],['Xilomax (zorbitrexano)',true],'no está en la hoja: queda la de la caja, a confirmar');
eq(R("medDrogaCatalogo_('atenolol')").droga,'atenolol','exacta');
eq(R("medDrogaCatalogo_('metoprolol')"),'','una droga distinta no se toma por parecida');
// sin catálogo no se marca nada
R("MED_DROGAS=null; medTabla_=function(){return [];};");
it=leer('Xilomax | zorbitrexano | 5 mg | comprimidos | 30');
eq(!!it.drogaConf,false,'sin hoja para comparar, no se marca');
// la marca pasa a la lista cuando completa un remedio que ya estaba
R("MED_DROGAS=null; medTabla_=function(){return __tabla;};");
R("var __yy={droga:'Xilomax'}; rcDrogaDeFoto_(__yy, rcFotoTexto_('Xilomax | zorbitrexano | 5 mg | comprimidos | 30')[0]);");
eq([R('__yy.droga'),R('__yy.drogaConf')],['Xilomax (zorbitrexano)',true],'la foto completa un remedio de la lista: lleva la marca a confirmar');
// ===== A14: el mismo remedio con dos grafías en la misma lista ("Terbenol Duo" y "Terbenol Dúo") =====
let u=R("rcSinRepetidos_([{droga:'Terbenol Duo',mg:'',por_dia:'1'},{droga:'Terbenol Dúo',mg:'10 mg',foto:'si'},{droga:'Enalapril',mg:'10 mg'}])");
eq([u.length,u[0].droga,u[0].mg,u[0].foto,u[0].por_dia],[2,'Terbenol Duo','10 mg','si','1'],'queda uno solo, completado con lo del otro');
u=R("rcSinRepetidos_([{droga:'Losartán',mg:'50 mg'},{droga:'Losartán Hidroclorotiazida',mg:'50 mg'},{droga:'Losartan',mg:'100 mg'},{droga:'Calvan',mg:'5 mg'},{droga:'Kalvan',mg:'5 mg'}])");
eq(u.map(x=>x.droga+' '+x.mg),['Losartán 50 mg','Losartán Hidroclorotiazida 50 mg','Losartan 100 mg','Calvan 5 mg'],'no une una combinación ni otra dosis; sí lo que suena igual (C/K)');
// en el camino real: dos grafías en la cola se preguntan una sola vez
R("var __env=[]; botText_=function(c,t){__env.push(t);return true;}; botButtons_=function(c,t){__env.push(t);return true;}; rcGuardar_=function(){}; medResolver_=function(){}; var __st={lista:[],cola:[{droga:'Terbenol Duo'},{droga:'Terbenol Dúo'}],actual:null,paso:'juntar',modo:'junto',adjs:[],dias:'',fotos:[]}; rcSeguir_({c:{wa_id:'549',datos:'{}'}},__st,'',false);");
eq([R('__st.cola.length'),(R('__env[0]').match(/Terbenol/gi)||[]).length],[1,1],'la pregunta nombra el remedio una sola vez');
console.log('receta_droga_catalogo: '+ok+' ok, '+fail+' fallas'); process.exit(fail?1:0);
