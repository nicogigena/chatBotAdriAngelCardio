const fs=require("fs"),vm=require("vm"),path=require("path");
let ok=0,fail=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)){ok++;} else {fail++;console.log("FALLA",m,"\n  got:",JSON.stringify(a),"\n  exp:",JSON.stringify(b));} };
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>"14/12/2026"}};
vm.createContext(ctx); ["Code.gs","Medicamentos.gs"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx));
const R=s=>vm.runInContext(s,ctx);
R("var LOG=[]; logError_=function(w,a,b,c){ LOG.push([a,b]); };");
// 1.9.516, caso real del 17/12 (datos inventados): el 15/12 pidió ciprofloxacina (un antibiótico); el 17/12 escribió "para solicitar una receta", el bot
// le ofreció "¿Sigue con la misma medicación?" con la ciprofloxacina, tocó "Sí, la misma", y después "Era para solicitar otra receta. Iruxol de 30 g
// para la escara del talón": la charla dijo "le anoto también el Iruxol" y la solicitud salió solo con la ciprofloxacina.
R(`txt_=function(k){return TXT[k]||k;}; var __out=[]; botButtons_=function(ctx,t){__out.push(t);}; botText_=function(ctx,t){__out.push(t);}; rcGuardar_=function(c,st){ c._st=st; };
 rcEstado_=function(c){ return c._st; }; recetaDemoraTxt_=function(){return '';}; rcFotosTxt_=function(){return '';}; var __ia=null; rcIA_=function(){ return __ia||{items:[]}; };`);
const cipro={droga:'ciprofloxacina',mg:'500 mg',forma:'cápsulas',x_caja:'14',por_dia:'2'};
const losar={droga:'Losartán',mg:'50 mg',forma:'comprimidos',x_caja:'30',por_dia:'1'};
const inicio=(lista,dias)=>R(`(function(){ __out=[]; LOG.length=0; __ia={items:[]}; var c={wa_id:'1',tramite:'receta',datos:JSON.stringify({_receta_ant:{ts:Date.now()-${dias}*86400000,lista:${JSON.stringify(lista)}}})}; recetaChatInicio_({c:c},'',''); return {paso:c._st.paso, ant:!!c._st.ant, out:__out.join(' | '), log:LOG.map(function(l){return l[0]+':'+l[1];})}; })()`);
// 1) un antibiótico de hace 2 días: no se ofrece repetir
let a=inicio([cipro],2);
eq(a.paso!=='repetir',true,'no ofrece la ciprofloxacina de hace 2 días: paso '+a.paso);
eq(/Sigue con la misma medicaci[oó]n/.test(a.out),false,'sin "¿Sigue con la misma medicación?"');
eq(a.log.some(x=>/^receta_ant_no_ofrecida/.test(x)),true,'registro receta_ant_no_ofrecida');
// 2) un antibiótico de hace un mes tampoco (tratamiento corto)
a=inicio([cipro],35); eq(a.paso!=='repetir',true,'un antibiótico no se repite aunque haga un mes');
// 3) la medicación de siempre de hace poco: tampoco
a=inicio([losar],5); eq(a.paso!=='repetir',true,'la de siempre de hace 5 días no se ofrece');
// 4) camino feliz: la de siempre de hace un mes se ofrece
a=inicio([losar],30); eq(a.paso,'repetir','la de siempre de hace un mes: se ofrece repetir');
eq(/Sigue con la misma medicaci[oó]n/.test(a.out),true,'con la pregunta de siempre');
// 5) "Era para solicitar otra receta" después de "Sí, la misma": vuelve a juntar con lo que nombró
const otra=(paso,tx,ia)=>R(`(function(){ __out=[]; LOG.length=0; __ia=${JSON.stringify(ia)}; var c={wa_id:'1',tramite:'receta',datos:'{}',_st:{modo:'repetir',lista:[${JSON.stringify(losar)}],ant:[${JSON.stringify(losar)}],cola:[],paso:'${paso}',fotos:[],adjs:[],nuevas:[]}}; var x=recetaChatPaso_({c:c},${JSON.stringify(tx)},''); return {x:x, paso:c._st.paso, lista:c._st.lista.length, adjs:(c._st.adjs||[]).reduce(function(s,a){return s+a.items.map(function(i){return i.droga;}).join(',');},''), out:__out.join(' | '), log:LOG.map(function(l){return l[0];})}; })()`);
let b=otra('fotos','Era para solicitar otra receta.\nIruxol de 30 g para la escara del talón',{items:[{droga:'Iruxol',mg:'30 g',forma:'crema'}]});
eq(b.x,true,'lo maneja la receta');
eq(b.lista,0,'la lista anterior se descarta');
eq(/Iruxol/.test(b.adjs),true,'queda anotado el Iruxol: '+b.adjs);
eq(b.paso,'juntar','vuelve a juntar remedios');
eq(b.log.indexOf('receta_otra_no_la_misma')>=0,true,'registro receta_otra_no_la_misma');
b=otra('repetir','No, era para otra receta',{items:[]});
eq([b.paso, /no es la misma/.test(b.out)],['juntar',true],'sin nombrar el remedio: pregunta cuál');
// 5b) 1.9.548 (examen de charlas E42): todo en una frase, "Era para otra receta: Iruxol" (marca sin dosis): no se pregunta "¿Qué remedio necesita?"
b=otra('fotos','Era para otra receta: Iruxol',{items:[{droga:'Iruxol',mg:'',forma:''}]});
eq([b.paso,/Iruxol/.test(b.adjs),/no es la misma/.test(b.out)],['juntar',true,false],'junta con el Iruxol sin repreguntar el nombre: '+b.out);
b=otra('repetir','Necesito otra receta, la del Iruxol',{items:[{droga:'Iruxol',mg:'',forma:''}]});
eq([/Iruxol/.test(b.adjs),/no es la misma/.test(b.out)],[true,false],'"necesito otra receta, la del Iruxol" también');
// 6) camino feliz: una pregunta cualquiera en el paso de las fotos sigue como antes
b=otra('fotos','¿Cuánto tarda?',{items:[]});
eq(b.log.indexOf('receta_otra_no_la_misma'),-1,'una pregunta no descarta la lista');
eq(/\u2014/.test(R('RC_OTRA_RECETA_RE.toString()+RC_AGUDO.toString()')),false,'sin la raya larga');
console.log(ok+' ok, '+fail+' mal'); if(fail) process.exitCode=1;
