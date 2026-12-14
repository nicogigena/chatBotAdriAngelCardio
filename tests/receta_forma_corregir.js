// 1.9.475, caso real (anonimizado, 14/12): al corregir la lista escribió "no la vitamina en pastillas. quiero", el bot dijo "Anoté el cambio" y la
// lista volvió igual (gotas), con otro orden. Ahora el cambio de forma lo hace el código.
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log('FALLA',m,'\n  got:',JSON.stringify(a),'\n  exp:',JSON.stringify(b));} };
const props={GEMINI_KEY:'x'};
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:(d,tz,f)=>f==='u'?'3':f==='dd/MM'?'09/12':'2026-12-09 10:00', base64Encode:()=>''}};
vm.createContext(ctx); ['Code.gs','Medicamentos.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
ctx.__env=[]; ctx.__ia=[]; ctx.__fotos={}; ctx.__sesion=[]; ctx.__roles=[];
vm.runInContext(`
 TEST_CHAT=true; __errs=[]; logError_=function(w,o,c,d){ __errs.push(o+'|'+c); };
 botText_=function(c,t){__env.push(t);return true;}; botButtons_=function(c,t,b){__env.push(t+' ['+b.map(function(x){return x.title}).join('|')+']');return true;};
 iaLlamar_=function(wa,mod,sis,herr,msgs,rol){ __roles.push(rol); return __ia.shift()||{}; };
 txt_=function(k){return TXT[k]||k;};
 rcLeer_=function(w,mid){ var x=__fotos[mid]; if(!x) return {tipo:'',medico:'',items:[]}; return {tipo:'caja',medico:'',items:x.map(rcLimpio_)}; };
 rcFotosSesion_=function(){return __sesion.slice();}; guardarSolicitud_=function(){}; guardarPaciente_=function(){}; iaHistorial_=function(){return [];};
 catalogo_=function(){return {receta:{destino:'Natalia',campos:[{campo:'primera_consulta',obl:true}]}, identificacion:{campos:[]}};};
`,ctx);
const R=(code)=>vm.runInContext(code,ctx);
const DIR='Calle Falsa 742';
const chat=(extra)=>{ ctx.__C={c:{wa_id:'5491100000012',tramite:'receta',sesion_ts:1,datos:JSON.stringify(Object.assign({identificacion:{nombre_apellido:'Paciente De Prueba',atendido_dra:'si',quien_escribe:'hija'},receta:{primera_consulta:'Si'},insumos:{que_necesita:'cama ortopédica',domicilio_entrega:DIR}},extra||{}))}}; ctx.__env.length=0; ctx.__roles.length=0; ctx.__ia.length=0; R('__errs.length=0'); };
const P=(t,f)=>{ ctx.__env.length=0; ctx.__t=t; ctx.__f=f||''; const r=R('recetaChatPaso_(__C,__t,__f)'); return {r:r, env:ctx.__env.slice()}; };
const stCorto=(cola)=>({lista:[],cola:cola,actual:null,paso:'corto',modo:'junto',adjs:[],dias:'',diasTxt:'',repDias:0,fotos:[],preguntaSig:'x'});
const it=(d,o)=>Object.assign({droga:d,mg:'50 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1',indico:'Dra. Angel'},o||{});
const stFinal=(lista,o)=>Object.assign({lista:lista,cola:[],actual:null,paso:'corregir_lista',adjs:[],dias:'no sabe',diasTxt:'',repDias:0,fotos:[]},o||{});
const st=()=>R('rcEstado_(__C.c)');
const L=()=>[it('Ezetimibe',{mg:'10 mg',x_caja:'30'}),it('Olmesartán',{mg:'20 mg',x_caja:'30'}),it('vitamina D3',{mg:'10.000 UI',forma:'gotas',x_caja:'',cajas:'1',por_dia:'10.000 unidades diarias'})];
chat({insumos:{}}); ctx.__st=stFinal(L()); R('rcGuardar_(__C.c,__st)');
let x=P('no la vitamina en pastillas.\nquiero');
const d3=st().lista.concat(st().cola).filter(y=>/vitamina/.test(y.droga))[0];
eq(d3.forma,'comprimidos','la vitamina pasa a comprimidos');
eq(/^Listo, cambié vitamina D3 a comprimidos\./.test(x.env[0]||''),true,'le dice qué cambió');
eq(ctx.__roles.filter(r=>/lista/.test(r||'')).length,0,'sin IA');
eq(st().lista.slice(0,2).map(y=>y.droga),['Ezetimibe','Olmesartán'],'los otros quedan en su lugar');
// camino feliz: un cambio que no es de forma sigue por la IA
chat({insumos:{}}); ctx.__st=stFinal(L()); R('rcGuardar_(__C.c,__st)'); ctx.__roles.length=0;
ctx.__ia.push({items:[{droga:'Ezetimibe',mg:'10 mg'},{droga:'Olmesartán',mg:'20 mg'}]});
P('sacar la vitamina');
eq(ctx.__roles.length>0,true,'sacar un remedio: lo lee la IA, como antes');
// nombra dos o ninguno: no adivina
chat({insumos:{}}); ctx.__st=stFinal(L()); R('rcGuardar_(__C.c,__st)');
eq(R(`rcCambioForma_(__C,rcEstado_(__C.c),'lo quiero en pastillas')`),false,'sin decir cuál, con varios: no');
console.log('receta_forma_corregir: '+ok+' ok, '+fail+' falla(s)');
