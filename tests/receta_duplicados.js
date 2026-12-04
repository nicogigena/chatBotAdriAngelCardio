// 1.9.402, caso real (anonimizado): el paciente escribió 6 remedios y después mandó la indicación con los mismos 6. El bot listó 8:
// "Entresto 50mg" quedó aparte de "Sacubitril- valsartán 25 mg, 2 por día" y "Espirinolactona 25" aparte de "Espironolactona 12,5 mg".
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`var __st=null;
var __prin={entresto:'sacubitrilo + valsartán',sacubitril:'sacubitril valsartan',espirinolactona:'espironolactona',espironolactona:'espironolactona',dapagliflosina:'dapagliflozina',dapagliflozina:'dapagliflozina',furosemida:'furosemida',bisoprolol:'bisoprolol',rosuvastatina:'rosuvastatina'};
medResolver_=function(){}; rcPresentaciones_=function(){}; rcSeguir_=function(ctx,st){ __st=st; }; rcGuardar_=function(){}; botText_=function(){};
medCompletar_=function(it){ var w=norm_(it.droga).split(/[^a-z]+/)[0]; if(__prin[w]) it.principio=__prin[w]; };
function __cons(adjs){ var st={paso:'juntar',adjs:adjs}; rcConsolidar_({c:{wa_id:'x',datos:'{}'}}, st); return st.cola; }`,ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b); if(A===B)ok++; else {fa++; console.log('FALLA',m,'\n got',A,'\n exp',B);} };
const C=(adjs)=>{ ctx.__a=adjs; return vm.runInContext('__cons(__a)',ctx); };
const texto={tipo:'texto',items:[{droga:'Dapagliflosina',mg:'10mg'},{droga:'Furosemida',mg:'40mg'},{droga:'Bisoprolol',mg:'2,5'},{droga:'Entresto',mg:'50mg'},{droga:'Espirinolactona',mg:'25'},{droga:'Rosuvastatina',mg:'40mg'}]};
const ind={tipo:'indicacion',medico:'Dr. Inventado',items:[{droga:'Furosemida',mg:'40 mg'},{droga:'Dapagliflozina',mg:'10 mg'},{droga:'Sacubitril- valsartán',mg:'25 mg',por_dia:'2'},{droga:'Bisoprolol',mg:'2,5 mg'},{droga:'Espironolactona',mg:'12,5 mg',por_dia:'1'},{droga:'Rosuvastatina',mg:'40 mg'}]};
let r=C([texto,ind]);
eq(r.length,6,'el caso real: 6 remedios, no 8');
const sac=r.filter(x=>/sacubitril/i.test(x.droga))[0], esp=r.filter(x=>/espironolactona/i.test(x.droga))[0];
eq([sac.mg,sac.por_dia||'',!!sac.mgDif],['50mg','',true],'Entresto: queda el mg del paciente, sin la toma de la indicación, con aviso');
eq([esp.mg,!!esp.mgDif,esp.origen],['25',true,'indicación'],'Espironolactona: igual, y sigue contando como de la indicación');
eq(/indicación dice 12,5 mg, 1 por día; el paciente escribió 25/.test(esp.mgDif),true,'el aviso para Natalia dice las dos dosis');
// Dos dosis en la misma indicación siguen siendo dos remedios
r=C([{tipo:'indicacion',medico:'x',items:[{droga:'Furosemida',mg:'40 mg'},{droga:'Furosemida',mg:'20 mg'}]}]);
eq(r.length,1,'misma droga escrita dos veces en la indicación: igual se junta en el primer paso (nombre igual)');
r=vm.runInContext(`rcUnirMismaDroga_([{droga:'Furosemida 40',principio:'furosemida',mg:'40 mg',origen:'indicación'},{droga:'Lasix',principio:'furosemida',mg:'20 mg',origen:'indicación'}])`,ctx);
eq(r.length,2,'dos dosis, las dos de la indicación: son dos remedios');
r=vm.runInContext(`rcUnirMismaDroga_([{droga:'Lasix',principio:'furosemida',mg:'40 mg'},{droga:'Furosemida',principio:'furosemida',mg:'20 mg',foto:'si',origen:'foto'}])`,ctx);
eq(r.length,2,'dos dosis escritas por el paciente: son dos remedios');
// Camino de siempre: misma dosis se junta sin aviso
r=vm.runInContext(`rcUnirMismaDroga_([{droga:'Levotiroxina',principio:'levotiroxina',mg:'75 mcg',origen:'receta',por_dia:'1'},{droga:'T4 Montpellier',principio:'levotiroxina',mg:'75'}])`,ctx);
eq([r.length,r[0].mgDif||'',r[0].por_dia],[1,'','1'],'misma dosis: se junta y queda la toma');
// Paciente primero (no pasa casi nunca): no se le pega la toma de la indicación
r=vm.runInContext(`rcUnirMismaDroga_([{droga:'Aldactone',principio:'espironolactona',mg:'25'},{droga:'Espironolactona',principio:'espironolactona',mg:'12,5 mg',por_dia:'1',origen:'indicación'}])`,ctx);
eq([r.length,r[0].mg,r[0].por_dia||''],[1,'25',''],'paciente primero: su mg, sin la toma');
console.log(ok+' ok, '+fa+' fallas');
