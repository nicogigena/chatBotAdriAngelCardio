// 1.9.513 (Nico, 16/12, datos inventados): sin atención con la Dra., hasta 5 remedios, salvo los que estén en un informe, una epicrisis o una indicación (foto o PDF). Se pide elegir una vez y, si insiste, sale igual con la etiqueta "Revisar Dra.".
const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
R(`txt_=function(k){return TXT[k]||k;}; var __out=[]; botButtons_=function(ctx,t){__out.push(t);}; botText_=function(ctx,t){__out.push(t);}; rcGuardar_=function(){}; rcAtendido_=function(){return false;};`);
const DR=['Enalapril','Atorvastatina','Metformina','Clopidogrel','Furosemida','Espironolactona','Levotiroxina'];
const L=(n,conDoc)=>JSON.stringify(Array.from({length:n},(_,i)=>({droga:DR[i],mg:'10 mg',forma:'comprimidos',x_caja:'30',por_dia:'1',cajas:'1',foto_ind:i<conDoc?'si':''})));
const res=(st)=>R(`(function(){ __out.length=0; LOG.length=0; var st=${st}; rcResumen_({c:{wa_id:'1',datos:'{}'}},st,''); return [__out.join(' || '), st.cincoN||0, !!st.masDe5, st.paso, LOG.map(function(x){return x[0];})]; })()`);
// 1) 7 remedios sin indicación: pide elegir, con lo de los informes
let r=res(`{lista:${L(7,0)},cola:[]}`);
eq([r[1],r[3]],[1,'corregir_lista'],'la primera vez pide elegir');
eq(/hasta 5 remedios, salvo los que estén indicados en un informe, una epicrisis o una indicación médica/.test(r[0]),true,'dice lo de los informes');
eq(/¿Cuáles 5 necesita\?/.test(r[0]),true,'pregunta cuáles 5');
// 2) insiste: sale la lista con el aviso de que lo revisa la Dra.
r=res(`{lista:${L(7,0)},cola:[],cincoN:1}`);
eq([r[2],r[3]],[true,'final'],'insiste: lista final marcada');
eq(/ella va a revisar la solicitud/.test(r[0]),true,'le dice que lo revisa la Dra.');
eq(r[4],['receta_mas_de_5'],'registro receta_mas_de_5');
// 3) con indicación de 3 de los 7: cuentan 4, no se le pide elegir
r=res(`{lista:${L(7,3)},cola:[]}`);
eq([r[1],r[2],r[3]],[0,false,'final'],'los indicados en un informe no cuentan');
// 4) camino feliz: 5 o menos, nada cambia
r=res(`{lista:${L(5,0)},cola:[]}`);
eq([r[1],r[2],/Esta es su solicitud/.test(r[0])],[0,false,true],'5 remedios: lista normal');
// 5) al enviar con más de 5: etiqueta "Revisar Dra." y el asunto del mail
R(`var __et=[]; etiquetaBot_=function(w,e){__et.push(e);}; var __cierre=null; cerrarTramite_=function(ctx,t,txt){ __cierre=ctx.c._mailReceta; };`);
const env=R(`(function(){ var c={wa_id:'1',datos:'{}'}; var st={lista:${L(7,0)},cola:[],masDe5:1,dias:'',fotos:[]}; rcEnviar_({c:c},st); return [__et, __cierre.prefijo, __cierre.alertas[0]]; })()`);
eq(env[0],['Revisar Dra.'],'etiqueta Revisar Dra.');
eq(/^Revisar Dra\. - /.test(env[1]),true,'el asunto del mail lo dice');
eq(/lo revisa la Dra\./.test(env[2]),true,'primer aviso del mail para Natalia');
eq(/\u2014/.test(R('TXT.receta_cinco+TXT.receta_cinco_revisa+TXT.receta_plazo')),false,'sin la raya larga');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
