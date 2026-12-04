// 1.9.411: al juntar la lista de recetas, Opus mira si quedó el mismo remedio dos veces con otro nombre (caso real: "Sarvalde" escrito y la caja
// leída "Starval D"). Solo con remedios de fuentes distintas, solo lo que da por seguro, y las reglas de las dosis mandan sobre la IA.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`var __ia=null, __llamadas=[], __log=[], __P={}; prop_=function(k){return __P[k]||'';}; gastoMes_=function(){return 0;}; topeMes_=function(){return 40;};
iaLlamar_=function(w,mod,sis,herr,msgs,rol){ __llamadas.push([mod.id,rol,msgs[0].content]); return __ia; }; logError_=function(w,t,a,b){ __log.push(t+': '+b); };`,ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b); if(A===B)ok++; else {fa++; console.log('FALLA',m,'\n got',A,'\n exp',B);} };
const R=(s)=>vm.runInContext(s,ctx);
const rev=(meds,ia)=>{ R(`__llamadas=[]; __log=[]; __ia=${JSON.stringify(ia)}; var M=${JSON.stringify(meds)}; rcRevisarRepetidos_({wa_id:'x'},M);`); return R('M.map(function(x){return x.droga+" "+(x.mg||"")+"|"+(x.foto||"")})'); };
// marca sin mg escrita y la droga de la caja: lo que las reglas no ven
let r=rev([{droga:'Entresto'},{droga:'Bisoprolol',mg:'2,5 mg'},{droga:'Sacubitrilo valsartán',mg:'50 mg',foto:'si',origen:'foto'}],{grupos:[{nros:[1,3],motivo:'Entresto es sacubitrilo + valsartán'}]});
eq(r,['Sacubitrilo valsartán 50 mg|si','Bisoprolol 2,5 mg|'],'junta marca y droga: queda el nombre de la caja con sus datos');
eq([R('__llamadas[0][0]'),R('__llamadas[0][1]')],['claude-opus-5-5','receta_revision'],'con Opus, rol receta_revision');
eq(/^receta_revision: .*Entresto/.test(R('__log[0]')),true,'queda anotado qué juntó y por qué');
// todo de una sola fuente: no se llama
rev([{droga:'Losartán',mg:'50 mg'},{droga:'Amlodipina',mg:'5 mg'}],{grupos:[]});
eq(R('__llamadas.length'),0,'todo escrito: no gasta');
// la IA se equivoca con dos dosis escritas: la regla manda
r=rev([{droga:'Furosemida',mg:'40 mg'},{droga:'Lasix',mg:'20 mg',foto:'si',origen:'foto'}],{grupos:[{nros:[1,2],motivo:'misma droga'}]});
eq(r.length,2,'misma droga en otra dosis, escrito y caja: son dos aunque la IA diga que no');
// drogas sabidas distintas: no
r=rev([{droga:'Losartán',mg:'50 mg',principio:'losartan'},{droga:'Valsartán',mg:'50 mg',principio:'valsartan',foto:'si'}],{grupos:[{nros:[1,2],motivo:'parecidos'}]});
eq(r.length,2,'losartán y valsartán: no se juntan');
// indicación con otra dosis contra lo escrito: se junta con el aviso a Natalia
R(`var M2=[{droga:'Espironolactona',mg:'12,5 mg',origen:'indicación',por_dia:'1'},{droga:'Aldactone',mg:'25 mg'}]; __ia={grupos:[{nros:[1,2],motivo:'misma droga'}]}; rcRevisarRepetidos_({wa_id:'x'},M2);`);
eq([R('M2.length'),R('M2[0].mg'),!!R('M2[0].mgDif')],[1,'25 mg',true],'indicación contra lo escrito: uno, con la dosis que compra y el aviso');
// apagado desde Config
R(`__P.RECETA_REVISION='no'`); rev([{droga:'Entresto'},{droga:'Sacubitrilo valsartán',foto:'si'}],{grupos:[{nros:[1,2],motivo:'x'}]});
eq(R('__llamadas.length'),0,'RECETA_REVISION = no: no se llama');
R(`__P.RECETA_REVISION=''; gastoMes_=function(){return 39;}`); rev([{droga:'Entresto'},{droga:'Sacubitrilo valsartán',foto:'si'}],{grupos:[]});
eq(R('__llamadas[0][0]'),'claude-sonnet-5-5','cerca del tope del mes: Sonnet');
// respuestas raras de la IA
r=rev([{droga:'A uno',mg:'1 mg'},{droga:'B dos',mg:'2 mg',foto:'si'}],{grupos:[{nros:[1,9],motivo:'x'},{nros:[2],motivo:'y'}]});
eq(r.length,2,'números fuera de la lista o grupos de uno: no hace nada');
console.log(ok+' ok, '+fa+' fallas');
