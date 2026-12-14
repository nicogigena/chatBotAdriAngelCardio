// 1.9.474, caso real (anonimizado, 14/12): una receta de 7 remedios por fotos, texto y audio terminó con 9 en la lista y el equipo la cargó a mano.
// (1) las dosis se comparaban como texto: "0,50" y "0,5", "100000 unidades" y "100.000 UI" quedaban como dos. (2) el audio transcribió mal las marcas
// ("Delipidfen", "Lafax", "Lifer", "Varex") y entraron como nuevos. (3) "Barex unipeg es" corregía la marca y quedaron los dos. (4) con la
// indicación pedida, la foto de las cajas se tomó como la indicación.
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
// (1) dosis
const M=(a,b)=>R(`rcMismo_(${JSON.stringify(a)},${JSON.stringify(b)})`);
eq(M({droga:'Tranquinal (alprazolam)',mg:'0,50 mg'},{droga:'Tranquinal (alprazolam)',mg:'0,5 mg'}),true,'0,50 y 0,5 son la misma dosis');
eq(M({droga:'TRIP D3',mg:'100000 unidades'},{droga:'Trip D3 (vitamina d3)',mg:'100.000 UI'}),true,'100000 y 100.000 son la misma dosis');
eq(M({droga:'Omeprazol',mg:'20 mg'},{droga:'Omeprazol',mg:'40 mg'}),false,'otra dosis sigue siendo otro remedio');
eq(R(`rcSinRepetidos_([{droga:'TRIP D3',mg:'100000 unidades'},{droga:'Trip D3',mg:'100.000 UI',x_caja:'1'}]).length`),1,'grafías: se unen');
// (2) marcas parecidas
const P2=(a,b)=>R(`rcNombreParecido_(${JSON.stringify(a)},${JSON.stringify(b)})`);
eq([P2({droga:'Delipidfen'},{droga:'Lipifen (atorvastatín)'}),P2({droga:'Lafax'},{droga:'ELAFAX LP (venlafaxina)'}),P2({droga:'Lifer'},{droga:'ELIFER (gabapentin)'}),P2({droga:'Varex Unipeg'},{droga:'Barex unipeg (peg 3350)'})],[true,true,true,true],'audio mal transcripto: es el de la lista');
eq([P2({droga:'Clonazepam'},{droga:'Lorazepam'}),P2({droga:'Losartan'},{droga:'Valsartan'}),P2({droga:'Trileptal'},{droga:'Trip D3'}),P2({droga:'Losartan',mg:'50 mg'},{droga:'Losartan',mg:'100 mg'})],[false,false,false,false],'drogas distintas u otra dosis: no');
// el bloque leído del audio: los nombres mal transcriptos completan los de la lista, no se agregan
const cola=[it('Lipifen (atorvastatín)',{mg:'10 mg',por_dia:'',indico:''}),it('ELAFAX LP (venlafaxina)',{mg:'75 mg',forma:'cápsulas',x_caja:'28',por_dia:'',indico:''}),it('ELIFER (gabapentin)',{mg:'600 mg',por_dia:'',indico:''}),it('Barex unipeg (peg 3350)',{mg:'',forma:'sobres',por_dia:'',indico:''})];
ctx.__st2={cola:JSON.parse(JSON.stringify(cola))};
R(`rcAplicarCorto_(__st2,{items:[{droga:'Delipidfen',por_dia:'1',indico:'cardiólogo'},{droga:'Lafax',mg:'75',por_dia:'2',indico:'psiquiatra'},{droga:'Lifer',mg:'600',por_dia:'1'},{droga:'Varex Unipeg',por_dia:'1 sobre',indico:'gastroenteróloga'},{droga:'Tranquinal',mg:'0,5',por_dia:'1'}]},'Delipidfen: un comprimido diario. Lafax 75: dos por día. Lifer 600: una por día. Varex Unipeg: un sobre por día. Tranquinal 0.5: uno por día')`);
const c2=R('__st2.cola');
eq(c2.length,5,'4 de la lista y Tranquinal (que no estaba): 5, no 9');
eq([c2[0].por_dia,c2[0].indico,c2[1].por_dia,c2[3].indico],['1','cardiólogo','2','gastroenteróloga'],'los datos quedan en los de la lista');
// (3) "Barex unipeg es" corrige el que acaba de anotar
chat({insumos:{}}); ctx.__st=Object.assign(stCorto([]),{paso:'juntar',cola:[],adjs:[{m:'',tipo:'texto',medico:'',items:[{droga:'Bares unipersonal',forma:'sobres'}]}]}); R('rcGuardar_(__C.c,__st)');
ctx.__ia.push({items:[{droga:'Barex unipeg',mg:'',forma:'',generico:''}]});
const r3=P('Barex unipeg es');
eq([/cambié/.test(r3.env[0]||''),st().adjs.reduce((n,a)=>n+a.items.length,0)],[true,1],'corrige la marca: queda uno');
// (4) con la indicación pedida, la foto de una caja no es la indicación
chat({insumos:{}}); ctx.__st=stFinal([it('Lipifen (atorvastatín)',{mg:'10 mg',indico:'cardiólogo',nuevo:true}),it('Rentop (risedronato)',{mg:'150 mg',indico:'endocrinóloga',nuevo:true})],{paso:'ind'}); R('rcGuardar_(__C.c,__st)');
ctx.__fotos.f1=[{droga:'Lipifen (atorvastatín)',mg:'10 mg',forma:'comprimidos',x_caja:'30'}];
R(`rcFotoCorta_(__C,rcEstado_(__C.c),'f1',function(){})`);
eq(st().lista.map(x=>x.foto_ind||''),['',''],'la caja no cuenta como indicación');
eq(st().lista[0].foto,'si','cuenta como la foto de la caja');
// camino feliz: la foto de una indicación sigue contando como indicación
chat({insumos:{}}); ctx.__st=stFinal([it('Rentop (risedronato)',{mg:'150 mg',indico:'endocrinóloga',nuevo:true})],{paso:'ind'}); R('rcGuardar_(__C.c,__st)');
R(`rcLeer_=function(){ return {tipo:'indicacion',medico:'',items:[rcLimpio_({droga:'Risedronato',mg:'150 mg'})]}; }; rcFotoCorta_(__C,rcEstado_(__C.c),'f2',function(){})`);
eq(st().lista[0].foto_ind,'si','la indicación sigue contando');
console.log('receta_audio_marcas: '+ok+' ok, '+fail+' falla(s)');
