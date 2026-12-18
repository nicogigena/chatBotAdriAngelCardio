// 1.9.538 (A72, caso real del 18/12, datos inventados): "Raquiferol D3 Caps" con la caja leída "vitamina a" quedó "(vitamina a) 100.000 UI".
// La caja gana salvo que la marca esté en el catálogo con otra droga (gana el catálogo) o el nombre diga D3 y la caja vitamina A (gana la IA). "A confirmar".
const fs=require('fs'),vm=require('vm'),path=require('path');
let ok=0,fa=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {fa++; console.log('FALLA',m,'\n got',JSON.stringify(a),'\n exp',JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>''}};
vm.createContext(ctx); ['Code.gs','Medicamentos.gs'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx));
const R=s=>vm.runInContext(s,ctx);
R(`var __err=[]; logError_=function(w,c,a,d){ __err.push(c+'|'+d); }; var __ia=null; iaLlamar_=function(){ return __ia; }; medTabla_=function(){ return __tab; }; var __tab=[];`);
const corre=(it,drIA,tab)=>{ R(`__tab=${JSON.stringify(tab||[])}; __err=[]; __ia={items:[{n:1,droga:${JSON.stringify(drIA)},forma:'cápsulas'}]}; var __it=${JSON.stringify(it)}; rcPresentaciones_({wa_id:'1'},[__it,{droga:'Enalapril',mg:'10 mg',forma:'comprimidos'}]);`); return R('__it'); };
let r=corre({droga:'Raquiferol D3 Caps',mg:'100.000 UI',forma:'',genFoto:true,principio:'vitamina a'},'colecalciferol');
eq(r.principio,'colecalciferol','D3 con la caja leída vitamina A: gana la IA');
eq(r.drogaConf,true,'queda a confirmar');
r=corre({droga:'Coroval',mg:'5 mg',forma:'',genFoto:true,principio:'perindopril'},'amlodipina',[{marca:'Coroval',droga:'Amlodipina'}]);
eq(r.principio,'amlodipina','la marca en el catálogo con otra droga: gana el catálogo');
r=corre({droga:'Losacor',mg:'50 mg',forma:'',genFoto:true,principio:'losartan'},'valsartan');
eq(r.principio,'losartan','sin catálogo ni D3: gana la caja, como antes');
eq(r.drogaConf===undefined,true,'sin marca a confirmar');
console.log(ok+' ok, '+fa+' mal'); if(fa) process.exitCode=1;
