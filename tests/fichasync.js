const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8');
// hoja Fichas simulada
function mkSheet(rows){return{
  rows,
  getLastRow(){return rows.length},
  getLastColumn(){return rows.reduce((m,r)=>Math.max(m,r.length),0)},
  getDataRange(){return{getValues:()=>rows.map(r=>r.slice())}},
  getRange(r,c,nr,nc){nr=nr||1;nc=nc||1;const self=this;return{
    getValues:()=>{const o=[];for(let i=0;i<nr;i++){const row=rows[r-1+i]||[];const x=[];for(let j=0;j<nc;j++)x.push(row[c-1+j]===undefined?'':row[c-1+j]);o.push(x)}return o},
    setValues:(v)=>{v.forEach((fila,i)=>{rows[r-1+i]=rows[r-1+i]||[];fila.forEach((x,j)=>rows[r-1+i][c-1+j]=x)})},
    setValue(x){rows[r-1]=rows[r-1]||[];rows[r-1][c-1]=x;return this},
    setNumberFormat(){return this},setFontWeight(){return this}}},
  setFrozenRows(){}
}}
const hd=['nro_afiliado','par','nombre_apellido','dni','fecha_nacimiento','fecha_ficha','faltan','revisar','cobertura','info','peso','altura','estado_civil','sexo'];
const sh=mkSheet([hd,['142280711224','00','Silvia Benitez','','','','peso, altura','','cápita','','','','Soltera','Femenino']]);
const sheets={Fichas:sh};
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 Utilities:{formatDate:()=>'2026-11-23 22:00'},
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})}};
vm.createContext(ctx);vm.runInContext(code,ctx);
ctx.__sheets=sheets;vm.runInContext('txt_=function(k){return TXT[k]||k}',ctx);
vm.runInContext(`ss_=function(){return{getSheetByName:function(n){return __sheets[n]||null},insertSheet:function(n){__sheets[n]=__mk();return __sheets[n]}}};`,ctx);
ctx.__mk=()=>mkSheet([]);
let ok=0,ff=0;const eq=(a,b,m)=>{if(JSON.stringify(a)===JSON.stringify(b))ok++;else{ff++;console.log('FALLA',m,JSON.stringify(a),'esperaba',JSON.stringify(b));}};
const cat={primera_vez:{campos:[{campo:'sexo',tramo:'1',obl:true},{campo:'peso',tramo:'1',obl:true},{campo:'altura',tramo:'1',obl:true},{campo:'estado_civil',tramo:'1',obl:true},{campo:'modalidad',tramo:'12 Turno',obl:true}]},identificacion:{campos:[]}};
cat.ficha_clinica={destino:'Natalia',ficha:true,campos:cat.primera_vez.campos.filter(f=>!/turno/i.test(f.tramo))};
ctx.__cat=cat;
const run=(c,d,id)=>{ctx.__c=c;ctx.__d=d;ctx.__id=id;return vm.runInContext('fichaSync_(__c,__cat,__d,__id)',ctx);};
// 1) paciente con ficha parcial: precarga sexo y estado civil, avisa, y no pide lo que ya está
let c={wa_id:'549',tramite:'primera_vez'},d={primera_vez:{}},id={nro_afiliado:'142280711224',par:'00',nombre_apellido:'Silvia Benitez',en_padron:'si'};
let r=run(c,d,id);
eq(r.nuevos.sort(),['estado_civil','sexo'],'precarga lo que está');
eq(r.aviso.indexOf('Me faltan')>0,true,'avisa que faltan datos');
eq(d.primera_vez.estado_civil,'Soltera','estado civil en datos');
// 2) contesta peso: se guarda en la hoja Fichas al momento
d.primera_vez.peso='52 kg';
r=run(c,d,id);
eq(sh.rows[1][hd.indexOf('peso')],'52 kg','peso guardado en Fichas');
eq(sh.rows[1][hd.indexOf('faltan')],'altura','faltan recalculado');
eq(r.aviso,'','el aviso sale una sola vez');
// 3) altura
d.primera_vez.altura='1,63 m';
run(c,d,id);
eq(sh.rows[1][hd.indexOf('altura')],'1,63 m','altura guardada');
eq(sh.rows[1][hd.indexOf('faltan')],'','ya no falta nada');
eq(sh.rows[1][hd.indexOf('estado_civil')],'Soltera','no pisa lo que ya estaba');
// 4) paciente sin ficha: se crea la fila a medida que contesta
c={wa_id:'550',tramite:'primera_vez'};d={primera_vez:{sexo:'Masculino'}};id={nro_afiliado:'150000000001',par:'01',nombre_apellido:'Juan Perez',en_padron:'no'};
r=run(c,d,id);
eq(sh.rows.length,3,'fila nueva');
eq(sh.rows[2][0],'150000000001','afiliado en la fila nueva');
eq(sh.rows[2][hd.indexOf('cobertura')],'extra cápita','cobertura');
eq(r.aviso,'','paciente nuevo: no dice que encontró su ficha');
d.primera_vez.peso='80 kg';run(c,d,id);
eq(sh.rows.length,3,'sigue siendo la misma fila');
eq(sh.rows[2][hd.indexOf('peso')],'80 kg','peso en la fila nueva');
// 4b) vuelve en una charla nueva con datos conservados (_fprecarga de la charla anterior): se vuelve a leer su ficha y no se la repregunta
{ const c2={wa_id:'549',tramite:'primera_vez',sesion_ts:222},d2={primera_vez:{},_fprecarga:'111|primera_vez'},id2={nro_afiliado:'142280711224',par:'00',nombre_apellido:'Silvia Benitez',en_padron:'si'};
const r2=run(c2,d2,id2);
eq(d2.primera_vez.sexo,'Femenino','charla nueva: sexo precargado de la ficha');
eq(d2.primera_vez.peso,'52 kg','charla nueva: peso precargado de la ficha');
eq(r2.aviso.indexOf('ficha')>=0,true,'charla nueva: avisa que ya tiene la ficha'); }
// 5) misma persona corrige lo que el bot escribió
d.primera_vez.peso='82 kg';run(c,d,id);
eq(sh.rows[2][hd.indexOf('peso')],'82 kg','corrige lo que escribió el bot');
// 6) pareja con otro nombre y mismo número: fila propia
c={wa_id:'549',tramite:'primera_vez'};d={primera_vez:{sexo:'Masculino'}};id={nro_afiliado:'142280711224',par:'01',nombre_apellido:'Roberto Gimenez',en_padron:'si'};
r=run(c,d,id);
eq(sh.rows.length,4,'otra persona con el mismo número: fila nueva');
eq(sh.rows[1][hd.indexOf('sexo')],'Femenino','no toca la ficha de la otra persona');
// 7) ficha completa: lo dice
sh.rows.push(['140099999999','00','Rosa Diaz','','','','','','','','60 kg','1,60 m','Viuda','Femenino']);
c={wa_id:'551',tramite:'primera_vez'};d={primera_vez:{}};id={nro_afiliado:'140099999999',par:'00',nombre_apellido:'Rosa Diaz',en_padron:'si'};
r=run(c,d,id);
eq(r.aviso.indexOf('ya está completa')>0,true,'ficha completa');
// 8) conflicto: no toca nada
c={wa_id:'552',tramite:'primera_vez'};d={primera_vez:{sexo:'Femenino'}};id={nro_afiliado:'140099999999',nombre_apellido:'Otra',ficha_conflicto:'x'};
const n=sh.rows.length;run(c,d,id);eq(sh.rows.length,n,'con conflicto no crea filas');

// 9) fichaPendiente_: una ficha que empezó el bot en la hoja Fichas se completa, no se vuelve a pedir entera
ctx.__cc={wa_id:'550',datos:JSON.stringify({identificacion:{nro_afiliado:'150000000001',nombre_apellido:'Juan Perez'}})};
const fp=vm.runInContext('fichaPendiente_(__cc,__cat)',ctx);
eq(!!fp&&fp.planilla===true&&Object.keys(fp.pre).indexOf('peso')>=0,true,'completa la fila que ya existe');
ctx.__cc={wa_id:'599',datos:JSON.stringify({identificacion:{nro_afiliado:'150000000777',nombre_apellido:'Sin Ficha'}})};
const fp2=vm.runInContext('fichaPendiente_(__cc,__cat)',ctx);
eq(!!fp2&&fp2.planilla===false,true,'sin fila: ficha nueva');

// 10) aviso previo: pedidos que necesitan ficha
const AV=(t,id,sesion)=>{const cc={wa_id:'700',tramite:t,sesion_ts:sesion||5,datos:'{}'};const dd={identificacion:id};cc._datos=dd;ctx.__c2=cc;ctx.__d2=dd;ctx.__id2=id;return vm.runInContext('fichaAvisoPrevio_(__c2,__cat,__d2,__id2)',ctx)};
cat.insumos={campos:[]};
const sinF=AV('insumos',{nro_afiliado:'150000000888',nombre_apellido:'Nicolas Perez'});
eq(sinF.indexOf('ficha clínica completa')>0&&sinF.indexOf('pañales o apósitos')>0,true,'sin ficha: avisa antes de empezar');
eq(AV('insumos',{nro_afiliado:'140099999999',nombre_apellido:'Rosa Diaz'}),'','ficha completa: no avisa');
const parc=AV('receta',{nro_afiliado:'142280711224',nombre_apellido:'Silvia Benitez'});
eq(parc.indexOf('Ya tenemos parte')>0||parc==='',true,'ficha parcial o completa segun la fila');
eq(AV('control',{nro_afiliado:'150000000888',nombre_apellido:'Nicolas Perez'}),'','un turno de control no necesita ficha');
eq(AV('insumos',{nro_afiliado:'150000000888'}),'','sin nombre todavía: no avisa');

// 11) pedido con datos que ya están en la ficha (peso): no se vuelve a preguntar
cat.insumos={campos:[{campo:'descripcion',tramo:'1',obl:true},{campo:'peso',tramo:'1',obl:true},{campo:'situacion',tramo:'1',obl:true}]};
sh.rows.push(['140077777777','00','Maria Lopez','','','','','','','','70 kg','1,55 m','Viuda','Femenino']);
c={wa_id:'800',tramite:'insumos',sesion_ts:9};d={insumos:{}};id={nro_afiliado:'140077777777',par:'00',nombre_apellido:'Maria Lopez',en_padron:'si'};
r=run(c,d,id);
eq(d.insumos.peso,'70 kg','pañales: el peso sale de la ficha');
eq(r.nuevos,['peso'],'solo lo que coincide');
eq(sh.rows[sh.rows.length-1][hd.indexOf('peso')],'70 kg','no toca la hoja en un pedido');
r=run(c,d,id);eq(r.nuevos,[],'una sola vez');

// 12) pedido (pañales) de un paciente sin ficha: la fila se crea desde el primer mensaje, con la identificación, y el peso se guarda al contestarlo
cat.insumos={campos:[{campo:'descripcion',tramo:'1',obl:true},{campo:'peso',tramo:'1',obl:true},{campo:'situacion',tramo:'1',obl:true}]};
const n0=sh.rows.length;
c={wa_id:'900',tramite:'insumos',sesion_ts:11};d={insumos:{descripcion:'Pañal elastizado grande'}};id={nro_afiliado:'150000000999',par:'01',nombre_apellido:'Nicolas Perez',en_padron:'no'};
r=run(c,d,id);
eq(sh.rows.length,n0+1,'pedido: fila creada desde el principio');
eq(sh.rows[n0][0],'150000000999','con el afiliado');
eq(sh.rows[n0][hd.indexOf('faltan')].indexOf('peso')>=0,true,'faltan todos los obligatorios de la ficha');
d.insumos.peso='98 kg';run(c,d,id);
eq(sh.rows.length,n0+1,'misma fila');
eq(sh.rows[n0][hd.indexOf('peso')],'98 kg','peso guardado al contestar el pedido');
// la ficha después: fila sin más datos que el peso => completa lo que falta, no dice que ya la tiene
c.tramite='ficha_clinica';d.ficha_clinica={};
const fp3=(()=>{ctx.__cc={wa_id:'900',datos:JSON.stringify({identificacion:id})};return vm.runInContext('fichaPendiente_(__cc,__cat)',ctx)})();
eq(!!fp3&&fp3.planilla===true&&fp3.pre.peso==='98 kg','true'==='true'?true:false,'ficha clinica retoma la fila con el peso');

// 13) receta: plazo de tres meses solo para quien todavía no se atendió
const envios=[];vm.runInContext('botText_=function(ctx,t){__envios.push(t)}',Object.assign(ctx,{__envios:envios}));
vm.runInContext("iaHistorial_=function(){return __hist;}; var __hist=[];",ctx);
const RP=(d,hist,ses)=>{envios.length=0;ctx.__dr=d;vm.runInContext('__hist='+JSON.stringify(hist||[]),ctx);ctx.__cx={c:{wa_id:'1',sesion_ts:ses||1,datos:'{}'}};vm.runInContext('var __t=recetaPlazoTxt_(__cx,__dr); if(__t) botText_(__cx,__t)',ctx);return envios.length};
eq(RP({receta:{primera_consulta:'No'}}),1,'no se atendió: se lo tranquiliza');
eq(RP({receta:{primera_consulta:'Si'}}),0,'ya se atendió: no hace falta');
eq(RP({receta:{},identificacion:{atendido_dra:'no (23/11/2026)'}}),1,'dato guardado: no se atendió');
eq(RP({receta:{primera_consulta:'No'},identificacion:{atendido_dra:'si'}}),0,'si ya se atendió con la Dra. no se avisa');
{ const dq={receta:{primera_consulta:'No'}}; eq(RP(dq),1,'primera vez en la charla'); eq(RP(dq),0,'una sola vez por charla'); eq(RP(dq,[],2),1,'otra charla: de nuevo'); }
eq(RP({receta:{primera_consulta:'No'}},[{role:'assistant',content:'Las recetas se hacen los primeros tres meses, le recomiendo sacar turno.'}]),0,'la IA ya lo dijo en la charla');
// turno de control (no es ficha ni pedido): con la identificación completa, el teléfono queda anotado en su ficha
{ const hT=sh.rows[0]; const nT=sh.rows.length; sh.rows.push(['142288656326','00','Dal Ruben','','','','peso','','','']);
  let cT={wa_id:'5491106424733',tramite:'control',sesion_ts:3},dT={control:{}},idT={nro_afiliado:'142288656326',par:'00',nombre_apellido:'Ruben Dal'};
  run(cT,dT,idT); const iTel=sh.rows[0].indexOf('telefonos');
  eq(iTel>=0 && String(sh.rows[nT][iTel]),'5491106424733','control: teléfono en la ficha');
  run(cT,dT,idT); eq(String(sh.rows[nT][iTel]),'5491106424733','no se repite');
  let cU={wa_id:'549000',tramite:'',sesion_ts:3},dU={},idU={nro_afiliado:'142288656326',par:'00',nombre_apellido:'Ruben Dal'};
  run(cU,dU,idU); eq(String(sh.rows[nT][iTel]),'5491106424733, 549000','otro teléfono sin trámite: se suma'); }
console.log(ok+' ok, '+ff+' fallas');
