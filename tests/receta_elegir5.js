// 1.9.404, caso real (anonimizado): 8 remedios (dos repetidos con otra dosis), "¿Cuáles 5 necesita?" y la paciente contestó con los 5 que necesitaba,
// con sus palabras ("Dapaglifosina", "Entresto 50mg (sacubitril-valsartan)", "Espirinolactona 25mg"). El bot dijo "Anoté el cambio", le preguntó cuántas
// pastillas trae la caja de 6 remedios ("Ya se lo dije muchas veces") y después volvió a listar 8.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx);
for (const f of ['Code.gs','Medicamentos.gs']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx);
vm.runInContext(`var __out=[], __ia=null, __iaTxt='', st=null;
rcIA_=function(c,modo,t){ __iaTxt=t; return __ia; }; rcGuardar_=function(){}; botText_=function(x,t){ __out.push(t); }; botButtons_=function(x,t){ __out.push(t); return true; };
medCompletar_=function(it){ var P={entresto:'sacubitrilo + valsartán'}; var w=norm_(it.droga).split(/[^a-z]+/)[0]; if(P[w] && !it.principio) it.principio=P[w]; };
rcEstado_=function(){ return st; };
function I(droga,mg,extra){ var o={droga:droga,mg:mg,forma:'comprimidos',por_dia:'1',nuevo:true,indico:'otro médico',foto_ind:'si',origen:'indicación',_pxc:1}; for(var k in (extra||{})) o[k]=extra[k]; return o; }
function __paso(t){ __out=[]; var r=recetaChatPaso_({c:{wa_id:'x',datos:'{}'}}, t, ''); return r; }`,ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b); if(A===B)ok++; else {fa++; console.log('FALLA',m,'\n got',A,'\n exp',B);} };
const R=(s)=>vm.runInContext(s,ctx);
const lista8=`[I('Furosemida','40 mg'),I('Dapagliflozina','10 mg',{principio:'dapagliflozina'}),I('Sacubitril- valsartán','25 mg',{principio:'sacubitril valsartan',por_dia:'2'}),I('Bisoprolol','2,5 mg'),
 I('Espironolactona','12,5 mg',{principio:'espironolactona'}),I('Rosuvastatina','40 mg'),{droga:'Entresto (sacubitrilo valsartan)',mg:'50 mg',forma:'comprimidos',principio:'sacubitrilo + valsartán',nuevo:true,_pxc:1},{droga:'Espironolactona',mg:'25 mg',forma:'comprimidos',principio:'espironolactona',nuevo:true,_pxc:1}]`;
const empezar=()=>R(`st={paso:'corregir_lista',cincoN:1,lista:${lista8},cola:[]}; null`);
// Lo que devuelve la IA con la instrucción nueva: los 5 que nombró, con sus palabras
const ia5={items:[{droga:'Furosemida'},{droga:'Dapaglifosina'},{droga:'Entresto',mg:'50mg',x_caja:'30'},{droga:'Bisoprolol'},{droga:'Espirinolactona',mg:'25mg',por_dia:'1/2'}]};
empezar(); R(`__ia=${JSON.stringify(ia5)}`); R(`__paso('Furosemida, Dapaglifosina, Entresto 50mg ( sacubritril-valsartan) 30 pastillas, Bisoprolol y Espirinolactona 25mg(1.25 por día)')`);
eq(/elegir hasta 5/.test(R('__iaTxt')),true,'a la IA se le dice que está eligiendo los 5');
eq(R('st.lista.length'),5,'quedan 5');
eq(/cuántas pastillas trae la caja/.test(R('__out.join(" ")')),false,'no vuelve a preguntar la caja');
eq(/¿Está bien así\?/.test(R('__out.join(" ")')),true,'va directo a confirmar');
eq(R('st.lista.map(function(x){return x.droga})'),['Furosemida','Dapagliflozina','Entresto (sacubitrilo valsartan)','Bisoprolol','Espironolactona'],'con los nombres de la lista, no los mal escritos');
eq(/^25/.test(R("st.lista.filter(function(x){return /espiro/i.test(x.droga)})[0].mg")),true,'la espironolactona que dijo: 25');
// Si la IA igual devuelve el repetido con otro nombre, el resumen no lo lista dos veces
empezar(); R(`__ia={items:[{droga:'Furosemida'},{droga:'Sacubitril- valsartán',mg:'25 mg'},{droga:'Entresto',mg:'50 mg'},{droga:'Bisoprolol'}]}`); R(`__paso('furosemida, entresto y bisoprolol')`);
eq(R('st.lista.length'),3,'la IA devolvió marca y droga (indicación 25, paciente 50): el resumen los junta en uno');
// Losartán no es Valsartán: uno nuevo sigue siendo nuevo
eq(R(`rcViejoDe_([{droga:'Valsartán',mg:'80 mg'}],{droga:'Losartán',mg:'50 mg'},[])`),null,'losartán y valsartán no se confunden');
eq(R(`rcViejoDe_([{droga:'Dapagliflozina',mg:'10 mg'}],{droga:'Dapaglifosina'},[]).droga`),'Dapagliflozina','error de tipeo: el mismo');
eq(R(`rcViejoDe_([{droga:'Furosemida',mg:'40 mg'},{droga:'Furosemida',mg:'20 mg'}],{droga:'Furosemida',mg:'20 mg'},[]).mg`),'40 mg','mismo nombre exacto: el primero (como antes)');
console.log(ok+' ok, '+fa+' fallas');
