const fs=require('fs'),vm=require('vm');
let src=fs.readFileSync('test.js','utf8');
src=src.slice(0,src.indexOf("R(`var C = {c:{wa_id:'54911'"));
src+=`
vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Importar.gs'),'utf8'), ctxObj);
let okk=0,ff=0;const eq2=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))okk++;else{ff++;console.log('FALLA',m,JSON.stringify(a));}};
const hd=JSON.parse(fs.readFileSync('/tmp/form_hd.json','utf8'));
const fila=(o)=>hd.map(h=>{ for (const k in o) if (h.indexOf(k)>=0) { const v=o[k]; return v; } return ''; });
// filas inventadas
const r1=fila({'nombre y apellido':'OLGA FERREYRA','Marca temporal':'2025-03-01 10:00','PAMI Nro':'15-20479604-21/00','Sexo':'Mujer','[VERDURA]':'Diario','[CARNE ROJA]':'1 vez por semana','[FRUTA]':'3 o más veces','[SAL]':'nunca','Tabaquismo':'ex fumadora','Diabetes]':'Sí','Vive solo':'Sí','Medicamento':'Enalapril 10mg mañana','Escolaridad':'secundario completo','Usa pañales':'Si','Tipo y tamaño':'elastizado G'});
const r2=fila({'nombre y apellido':'Olga Ferreyra','Marca temporal':'2024-01-01 10:00','PAMI Nro':'152047960421 00','Cuanto pesa':'65','Alergias':'penicilina'});
const r3=fila({'Apellido y Nombre':'Juan Perez','Marca temporal':'2024-05-01','PAMI Nro':'1234','Alcohol':'socialmente','Actividad física':'camina todos los días'});
const tabs={ Fichas_form:[hd,r1,r2,r3] };
ctxObj.__tabs=tabs;
vm.runInContext(\`
var __bg={},__notas={}; var __ss={ getSheetByName:function(n){ var t=__tabs[n]; if(!t) return null; return mkSheet(n); }, insertSheet:function(n){ __tabs[n]=[]; return mkSheet(n);} };
function mkSheet(n){ var t=__tabs[n]; return { getLastRow:function(){return __tabs[n].length;}, getLastColumn:function(){return (__tabs[n][0]||[]).length;},
  getDataRange:function(){ return { getValues:function(){ return __tabs[n].map(function(r){return r.slice();}); } }; },
  clear:function(){ __tabs[n]=[]; }, setFrozenRows:function(){},
  getRange:function(r,c,nr,nc){ return { setValues:function(v){ for(var i=0;i<v.length;i++){ __tabs[n][r-1+i]=__tabs[n][r-1+i]||[]; for(var j=0;j<v[i].length;j++) __tabs[n][r-1+i][c-1+j]=v[i][j]; } return this; }, setFontWeight:function(){return this;}, setNumberFormat:function(){return this;}, setBackgrounds:function(b){ __bg[n]=b; return this;}, setNotes:function(x){ __notas[n]=x; return this;},
    getValues:function(){ var o=[]; for(var i=0;i<nr;i++){ o.push((__tabs[n][r-1+i]||[]).slice(c-1,c-1+nc)); } return o; } }; } }; }
ss_=function(){return __ss;};
SpreadsheetApp={getActive:function(){return {toast:function(){}};}};
\`, ctxObj);
const msg=vm.runInContext('importarFichas()',ctxObj);
console.log(msg);
const F=tabs.Fichas, H=F[0];
const g=(row,c)=>F[row][H.indexOf(c)];
eq2(F.length,2,'1 ficha (Olga duplicada se unió; Juan a Revisar)');
const im=F.findIndex(r=>r[0]==='152047960421');
eq2([g(im,'par'),g(im,'nombre_apellido'),g(im,'sexo'),g(im,'alim_verdura'),g(im,'alim_carne_roja'),g(im,'alim_fruta'),g(im,'alim_sal'),g(im,'tabaquismo'),g(im,'fam_diabetes'),g(im,'convivencia'),g(im,'escolaridad'),g(im,'usa_panales'),g(im,'peso'),g(im,'alergias')],
  ['00','Olga Ferreyra','Femenino','DIARIO','1 VEZ POR SEMANA','3 O MÁS VECES','NUNCA','Ex fumador','Si','Solo/a','Secundario','Si: elastizado G','65','penicilina'],'normaliza y junta duplicados');
eq2(/2 respuestas/.test(g(im,'info')),true,'avisa duplicado en info');
eq2(g(im,'faltan').split(', ').indexOf('altura')>=0 && g(im,'faltan').indexOf('alim_verdura')<0,true,'faltan bien');
eq2([tabs.Revisar.length, tabs.Revisar[1][0], tabs.Revisar[1][1]],[2,'afiliado con formato desconocido',4],'Juan va a Revisar con la fila original');
eq2(vm.runInContext('[__bg.Fichas_form[2][0], __bg.Fichas_form[0][0], /Revisar/.test(__notas.Fichas_form[2][0])]',ctxObj), ['#f4cccc',null,true], 'marca filas en Fichas_form (repetidas sin color)');
eq2(/Columnas sin usar/.test(msg),false,'todas las columnas mapeadas');

vm.runInContext(\`
var __s=[],__m=[]; MailApp={sendEmail:function(to,s,b){__m.push(b);}}; botText_=function(x,t){__s.push(t);}; guardarSolicitud_=function(){}; guardarPaciente_=function(){};
var __p0=prop_; prop_=function(k){ return {MAIL_NATALIA:'n@x'}[k] || __p0(k); };
iaHistorial_=function(){return [{role:'user',content:'x'}];}; var __cola=[]; iaLlamar_=function(w,m,s,t,ms,rol){ if(rol==='resumen') return {resumen:'R'}; return __cola.shift()||null; };
var C={c:{wa_id:'549',estado:'bot',tramite:'derivacion_especialista',datos:JSON.stringify({identificacion:{quien_escribe:'paciente',nombre_apellido:'Olga Ferreyra',nro_afiliado:'152047960421',par:'00'},derivacion_especialista:{especialidad:'Cardiología',motivo:'Control'}}),pendientes:'',ia_turnos:3,sesion_ts:1},row:2,sh:null};
__cola=[{respuesta:'Listo',listo:true,derivar:false,tramite:'derivacion_especialista',datos:{}},{respuesta:'¿Cuánto mide?',listo:false,derivar:false,tramite:'ficha_clinica',datos:{}}];
pasoIA_(C);
\`, ctxObj);
const R2=(x)=>vm.runInContext(x,ctxObj);
eq2(R2("[JSON.parse(C.c.datos).identificacion.ficha_clinica, C.c.tramite, __s[0], JSON.parse(C.c.datos).ficha_clinica.sexo, JSON.parse(C.c.datos)._ficha_planilla]"), ['si (planilla)','ficha_clinica','[ficha_completar]','Femenino','si'], 'vincula, precarga y pide solo lo que falta');
eq2(R2("faltantes_(__cat, datos_(C.c), 'ficha_clinica').map(function(x){return x.f.campo;}).indexOf('sexo')"), -1, 'no vuelve a pedir lo que ya tenía');
R2("var dd=JSON.parse(C.c.datos); __cat.ficha_clinica.campos.forEach(function(f){ if(f.obl && !dd.ficha_clinica[f.campo]) dd.ficha_clinica[f.campo]='nuevo'; }); C.c.datos=JSON.stringify(dd); delete C.c._datos; __s=[]; __m=[]; __cola=[{respuesta:'Gracias',listo:true,derivar:false,tramite:'ficha_clinica',datos:{}}]; pasoIA_(C);");
const F2=tabs.Fichas, im2=F2.findIndex(r=>r[0]==='152047960421');
eq2([F2[im2][H.indexOf('altura')], F2[im2][H.indexOf('sexo')], F2[im2][H.indexOf('faltan')]], ['nuevo','Femenino',''], 'guarda en la fila de Fichas solo lo nuevo');
eq2(R2("[C.c.tramite, __m.length, /el bot completó lo que faltaba/.test(__m[0]||''), /planilla, completada/.test(JSON.parse(C.c.datos).identificacion.ficha_clinica)]"), ['',1,true,true], 'cierra y avisa en el mail');


const ej = ['PEREZ ANA MARIA ','7/7/2026 16:29:21','','','','PEREZ ANA MARIA ','14000000000100','11111111','2/7/1963','63','Femenino ','Hipertensión, Diabetes','Cesárea','Insulina 10 UI mañana\\nEnalapril 2.5 mg a las 8h\\n','','No','Casada','Primario','Calle 123 CABA','11 1111 ','PAMI','Juan Perez ','1111','x@y.com','Si','Si','No se','','No','No','Si','No','No','Nunca','No','Sedentario','3 O MAS VECES','3 O MAS VECES','3 O MAS VECES','1 VEZ POR SEMANA','1 VEZ POR SEMANA','NUNCA','3 O MAS VECES','NUNCA','Si','Si','Si','Si','Si','Si','Si','No','No','Si','No','Si','No','No','Salgo a caminar'];
while (ej.length < hd.length) ej.push('');
tabs.Fichas_form=[hd,ej]; tabs.Fichas=undefined; delete tabs.Fichas;
vm.runInContext('importarFichas()',ctxObj);
const F3=tabs.Fichas,H3=F3[0],g3=(c)=>F3[1][H3.indexOf(c)];
eq2([g3('nro_afiliado'),g3('par'),g3('nombre_apellido'),g3('fecha_nacimiento'),g3('fecha_ficha'),g3('otra_cobertura'),g3('medicacion'),g3('fam_cancer'),g3('fam_demencia'),g3('vac_covid'),g3('alim_carne_roja'),g3('alim_sal'),g3('puede_cocina'),g3('caida_ultimo_anio'),g3('alteraciones_visuales'),g3('convivencia'),g3('actividades_sociales')],
 ['140000000001','00','Perez Ana Maria','02/07/1963','2026-07-07 16:29','No','Toma: Insulina 10 UI mañana / Enalapril 2.5 mg a las 8h','No recuerdo','','Si','3 O MÁS VECES','NUNCA','Si','Si','Si','Con familia','Salgo a caminar'],'fila con la forma del ejemplo');
console.log('faltan:', g3('faltan'), '| revisar:', g3('revisar'));
console.log(okk+' ok, '+ff+' fallas');
`;fs.writeFileSync('/tmp/importar_run.js',src);
