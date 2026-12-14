// 1.9.475, casos reales (anonimizados, 14/12). (1) Contestó el bloque en varias líneas: "vitamina D3 / 10.000 unidades / diarias" y la lista quedó
// "vitamina D3 10 mg gotas 3": el 3 de "D3" como unidades por caja y el 10 de "10.000" como los mg. (2) En "Iniciar gestión" el equipo escribió que
// ya se había atendido con la Dra. y la receta se lo volvió a preguntar.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:()=>'14/12/2026'}};
vm.createContext(ctx); ['Code.gs','Medicamentos.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
const R=s=>vm.runInContext(s,ctx);
const T='Ezetimibe 10mg\nmedico anterior\nvitamina D3 \n10.000 unidades\ndiarias\nmedico anterior';
R(`__st={cola:[{droga:'Ezetimibe',forma:'comprimidos',por_dia:'1'},{droga:'vitamina D3',forma:'gotas'}]}`);
R(`rcAplicarCorto_(__st,{items:[{droga:'Ezetimibe',mg:'10 mg',indico:'médico de cabecera anterior'},{droga:'vitamina D3',mg:'10 mg',x_caja:'3',cajas:'3',por_dia:'10.000 unidades diarias',indico:'médico de cabecera anterior'}]},${JSON.stringify(T)})`);
const c=R('__st.cola');
eq([c[0].mg,c[1].mg||'',c[1].x_caja||'',c[1].cajas||'',c[1].por_dia],['10 mg','','','','10.000 unidades diarias'],'el 3 de D3 y el 10 de 10.000 no se toman');
eq(R(`rcLimpio_({droga:'vitamina D3',mg:'10.000',forma:'gotas'}).mg`),'10.000 UI','10.000 de vitamina D son UI');
eq(R(`rcLimpio_({droga:'Metformina',mg:'850',forma:'comprimidos'}).mg`),'850 mg','camino feliz: 850 son mg');
// camino feliz: los números sueltos sí
R(`__st={cola:[{droga:'Losartan',forma:'comprimidos'}]}`);
R(`rcAplicarCorto_(__st,{items:[{droga:'Losartan',mg:'50 mg',x_caja:'30',cajas:'2',por_dia:'1'}]},'Losartan 50, caja de 30, uso 2 cajas, uno por día')`);
eq([R('__st.cola[0].mg'),R('__st.cola[0].x_caja'),R('__st.cola[0].cajas')],['50 mg','30','2'],'números sueltos: se toman');
R(`__st={cola:[{droga:'Losartan',forma:'comprimidos'}]}`);
R(`rcAplicarCorto_(__st,{items:[{droga:'Losartan',cajas:'1'}]},'una caja por mes')`);
eq(R('__st.cola[0].cajas'),'1','"una caja": se toma');
// (2) Iniciar gestión
const I=(t,tr)=>R(`(function(){ var d={}; var r=instrDatos_(d,${JSON.stringify(t)},${JSON.stringify(tr)}); return [r,(d.identificacion||{}).atendido_dra||'',(d.receta||{}).primera_consulta||'']; })()`);
eq(I('Ya se atendió con la Dra., pide las recetas de siempre','receta'),['atendido_dra=si','si','Si'],'ya se atendió');
eq(I('es paciente de la Dra hace años','receta'),['atendido_dra=si','si','Si'],'es paciente');
eq(I('Todavía no se atendió con la Dra.','receta'),['atendido_dra=no','no (14/12/2026)','No'],'todavía no');
eq(I('Pedile la foto de la orden','estudios'),['','',''],'sin nada de eso: no anota');
eq(R(`(function(){ var d={identificacion:{atendido_dra:'no (01/12/2026)'}}; instrDatos_(d,'ya se atendió con la Dra','receta'); return rcAtendido_({datos:JSON.stringify(d)}); })()`),true,'lo del equipo manda sobre lo anotado: la receta no lo pregunta');
console.log('receta_lineas_d3: '+ok+' ok, '+fail+' falla(s)');
