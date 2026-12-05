// 1.9.414: la misma caja de Sarval D (valsartán + hidroclorotiazida) quedó en tres filas de la hoja Medicamentos: "160/12,5 mg" contra
// "160 mg / 12,5 mg", y la marca "Sarval D 160/12,5" tomada como otra marca. También "0.50 mg" contra "0,5 mg".
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); for (const f of ['Code.gs','Medicamentos.gs']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{if(a===b)ok++; else {fa++; console.log('FALLA',m,'| got',a,'| exp',b);}};
const C=x=>ctx.medConcNorm_(x), M=x=>ctx.medMarca_(x);
eq(C('160/12,5 mg'),'160MG/12.5MG','barra con una sola unidad');
eq(C('160 mg / 12,5 mg'),C('160/12,5 mg'),'con unidad en cada parte: igual');
eq(C('200 mg + 120 mg'),'200MG/120MG','con +');
eq(C('0.50 mg'),C('0,5 mg'),'ceros de más');
eq(C('22.5 mg'),'22.5MG','decimal normal');
eq(C('100 mcg/dosis'),'100MCG/DOSIS','por dosis no cambia');
eq(C('100.000 UI'),'100000UI','miles');
eq(C('5'),'5MG','sin unidad');
eq(C('10 mg/ml'),'10MG/ML','por ml no cambia');
eq(C('0,5 mg / 0,4 mg'),'0.5MG/0.4MG','dutasterida tamsulosina');
eq(C('1000 mg'),'1000MG','no saca ceros de enteros');
eq(M('Sarval D 160/12,5'),'Sarval D','marca con dosis combinada');
eq(M('Coroval 5'),'Coroval','marca con dosis simple');
eq(M('Coroval 5 (amlodipina)'),'Coroval','con paréntesis');
eq(M('Tansiloprost Duo'),'Tansiloprost Duo','marca sin número');
const f={marca:'Sarval D',droga:'valsartan hidroclorotiazida',concentracion:'160/12,5 mg',forma:'comprimidos',x_caja:'30'};
const o={marca:'Sarval D 160/12,5',droga:'valsartan hidroclorotiazida',concentracion:'160 mg / 12,5 mg',forma:'comprimidos',x_caja:'30'};
eq(ctx.medMisma_(f,o,'otro'),true,'es la misma fila: no se duplica');
console.log(ok+' ok, '+fa+' fallas');
