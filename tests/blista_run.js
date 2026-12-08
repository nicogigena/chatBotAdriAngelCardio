const fs=require('fs'),vm=require('vm');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},CacheService:{getScriptCache:()=>({get:()=>null,put(){}})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'),ctx);
vm.runInContext("logError_=function(){}; var CAT={primera_vez:{campos:['vac_antigripal','vac_neumococo','vac_covid','vac_herpes','vac_doble_adulto','fam_cardiovascular','fam_diabetes','fam_cancer','fam_demencia'].map(function(k){return {campo:k};})}};",ctx);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,'\n',JSON.stringify(a),'\n',JSON.stringify(b));} };
const VQ='¿Cuáles de estas vacunas tiene? Antigripal, neumococo, COVID, herpes zóster y doble adulto. Puede contestarme escribiendo o con un audio, y si no se acuerda, dígamelo.';
const FQ='¿En la familia directa (padres, hermanos o hijos) hubo alguna de estas enfermedades? Enfermedades del corazón, diabetes, cáncer o demencia.';
const run=(q,a,dt)=>{ ctx.__c={tramite:'primera_vez',datos:JSON.stringify({primera_vez:dt||{}})}; ctx.__m=[{role:'assistant',content:q},{role:'user',content:a}]; vm.runInContext('bloqueGlobal_(__c,CAT,__m)',ctx); return JSON.parse(ctx.__c.datos).primera_vez; };
let r=run(VQ,'Para la gripe, comida, neumococo.');
eq([r.vac_antigripal,r.vac_neumococo,r.vac_covid,r.vac_herpes,r.vac_doble_adulto],['Si','Si','Si','No','No'],'caso Hugo');
r=run(VQ,'Todas menos la de herpes'); eq([r.vac_herpes,r.vac_covid,r.vac_antigripal],['No','Si','Si'],'todas menos');
r=run(VQ,'antigripal y covid, las otras no me acuerdo'); eq([r.vac_antigripal,r.vac_covid,r.vac_neumococo,r.vac_herpes],['Si','Si','No recuerdo','No recuerdo'],'el resto no recuerda');
r=run(VQ,'la antigripal si, la de herpes no'); eq([r.vac_antigripal,r.vac_herpes,r.vac_covid],['Si','No','No'],'negada');
r=run('¿Se dio también alguna de estas: COVID, herpes zóster o doble adulto?','Covid',{vac_antigripal:'Si',vac_neumococo:'Si'}); eq([r.vac_covid,r.vac_herpes,r.vac_doble_adulto],['Si','No','No'],'segunda pregunta');
r=run(FQ,'mi papá tuvo diabetes'); eq([r.fam_diabetes,r.fam_cardiovascular,r.fam_cancer,r.fam_demencia],['Si','No','No','No'],'familia');
r=run(VQ,'todas'); eq(r.vac_herpes,'Si','todas sigue igual');
r=run(VQ,'no'); eq(r.vac_herpes,'No','no sigue igual');
r=run('¿Cuál es su dirección?','Arribeños 2490'); eq(r,{},'otra pregunta: nada');
const V=r=>[r.vac_antigripal,r.vac_neumococo,r.vac_covid,r.vac_herpes,r.vac_doble_adulto];
eq(V(run(VQ,'no ninguna solo la antigripal')),['Si','No','No','No','No'],'solo la antigripal sin comas');
eq(V(run(VQ,'Me di la antigripal y la del covid pero no la de neumococo')),['Si','No','Si','No','No'],'pero no al final');
eq(V(run(VQ,'me di la antigripal no la de covid')),['Si','No','No','No','No'],'no en el medio');
eq(V(run(VQ,'covid no, gripe si')),['Si','No','No','No','No'],'covid no');
eq(V(run(VQ,'no me acuerdo si la de herpes, la gripe si')),['Si','No','No','No recuerdo','No'],'no recuerdo de una');
eq(V(run(VQ,'la gripe y la sputnik, de las otras ni idea')),['Si','No recuerdo','Si','No recuerdo','No recuerdo'],'marca y resto ni idea');
eq(V(run(VQ,'Prevenar y la shingrix')),['No','Si','No','Si','No'],'marcas');
eq(V(run(VQ,'ni la de herpes ni la doble, el resto si')),['Si','Si','Si','No','No'],'ni..ni, resto si');
eq(V(run(VQ,'la antitetanica nada mas')),['No','No','No','No','Si'],'antitetanica');
// segunda pregunta con botones: ahora sin botones si nombra varias
eq(vm.runInContext("bloqueAbierto_('vac_covid','¿Se dio también alguna de estas: COVID, herpes zóster o doble adulto?')",ctx),true,'segunda pregunta del bloque: abierta');
eq(vm.runInContext("bloqueAbierto_('vac_herpes','¿Se dio la de herpes zóster?')",ctx),false,'una sola: con botones');

// ===== 1.9.424: antecedentes familiares y vacunas anotados al revés (hoja Errores, bloque_lista). Los textos son inventados; la forma es la real =====
// Ante la duda no se anota nada (queda {} y bloqueGlobal_ devuelve []): lo interpreta la IA.
const F=r=>[r.fam_cardiovascular,r.fam_diabetes,r.fam_cancer,r.fam_demencia];
const N=(q,a)=>{ const r=run(q,a); return [vm.runInContext('bloqueGlobal_(__c,CAT,__m)',ctx).length, Object.keys(r).length]; }; // [lo que devuelve, cuántos campos anotó]
// 1) negación general al principio
eq(F(run(FQ,'No, en mi familia nada de eso. Corazón diabetes cáncer demencia no')),['No','No','No','No'],'1) negación general y los ítems con el no al final: todos No');
eq(run(FQ,'No, nada. Corazón, diabetes, cáncer, demencia no'),{},'1) negación general y los ítems separados por comas: no se anota (antes Sí, Sí, Sí, No)');
eq(run(FQ,'No hubo. Corazón, diabetes, cáncer'),{},'1) "no hubo" y después los nombra: nunca Sí');
eq(run(FQ,'en mi familia no, cáncer'),{},'1) "en mi familia no" y un ítem suelto: no se anota');
eq(F(run(FQ,'No. Corazón no, diabetes no')),['No','No','No','No'],'1) cada uno con su no: se resuelve solo');
// 2) sí y no alternados sin comas
eq(F(run(FQ,'corazon si diabetes si cancer no demencia no')),['Si','Si','No','No'],'2) ítem sí/no sin comas: el de cada uno (antes Sí, Sí, Sí, No)');
eq(V(run(VQ,'antigripal no neumococo no covid si')),['No','No','Si','No','No'],'2) lo mismo en vacunas');
eq(V(run(VQ,'antigripal si neumococo si covid si herpes no doble no')),['Si','Si','Si','No','No'],'2) las cinco');
// 3) lo que tuvo él no es de la familia
eq(run(FQ,'yo tuve 2 infartos y me pusieron 3 stents'),{},'3) "yo tuve": no se anota (antes Cardiovascular familiar = Sí)');
eq(run(FQ,'no tuve nada de eso, la presión la tengo yo'),{},'3) "la presión la tengo yo": no se anota');
eq(run(FQ,'tengo tiroides y presión'),{},'3) "tengo": no se anota');
eq(run(FQ,'mi papá tuvo diabetes y yo tengo presión'),{},'3) nombra al papá, pero la presión es suya: no se anota');
// 4) varias negaciones en vacunas
eq(V(run(VQ,'no me di ni la antigripal ni la del neumococo, la del covid sí y las otras tampoco')),['No','No','Si','No','No'],'4) varias negaciones: solo covid en Sí');
eq(run(VQ,'no me di la antigripal, la del neumococo, la de herpes'),{},'4) el "no" del principio puede valer para las que siguen: no se anota');
eq(run(VQ,'la antigripal no me la di nunca ni la de covid sin embargo la doble'),{},'4) negaciones que no se sabe a cuál van: no se anota');
// red de seguridad: con dudas, bloqueGlobal_ devuelve [] y no anota por otro camino
eq(N(FQ,'yo tuve 2 infartos y me pusieron 3 stents'),[0,0],'con dudas: bloqueGlobal_ devuelve [] y no anota nada');
eq(N(FQ,'no, nada, tengo presión'),[0,0],'con dudas y un "no" adelante: el todoNo tampoco la anota');
// camino feliz de cada uno
eq(F(run(FQ,'mi mamá tuvo cáncer y mi papá diabetes')),['No','Si','Si','No'],'feliz: mamá cáncer y papá diabetes');
eq(F(run(FQ,'mi hermano tiene diabetes')),['No','Si','No','No'],'feliz: "tiene" es del hermano');
eq(F(run(FQ,'tengo un hermano con diabetes')),['No','Si','No','No'],'feliz: "tengo un hermano" nombra a un familiar');
eq(V(run(VQ,'la antigripal sí, la de herpes no')),['Si','No','No','No','No'],'feliz: una sí y otra no');
eq(V(run(VQ,'tengo la antigripal y la de covid')),['Si','No','Si','No','No'],'feliz: en vacunas "tengo" es lo normal');
eq(F(run(FQ,'no')),['No','No','No','No'],'feliz: "no" solo sigue anotando todo en No');
console.log(ok+' ok, '+f+' fallas');
