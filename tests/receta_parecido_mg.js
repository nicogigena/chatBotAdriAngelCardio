// 1.9.407, caso real (anonimizado): el paciente escribió "Sarvalde 160/12,5" y la foto de la caja se leyó "Starval D 160/12,5" (es Sarval D).
// Quedaron dos remedios: se le preguntó dos veces cuántos toma y se le pidió la foto de la caja que ya había mandado.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'..','Code.gs'),'utf8'),ctx);
vm.runInContext(`var __st=null; medResolver_=function(){}; medCompletar_=function(){}; rcPresentaciones_=function(){}; rcSeguir_=function(ctx,st){ __st=st; }; rcGuardar_=function(){}; botText_=function(){};
function __cons(adjs){ var st={paso:'juntar',adjs:adjs}; rcConsolidar_({c:{wa_id:'x',datos:'{}'}}, st); return st.cola; }`,ctx);
let ok=0,fa=0; const eq=(a,b,m)=>{const A=JSON.stringify(a),B=JSON.stringify(b); if(A===B)ok++; else {fa++; console.log('FALLA',m,'\n got',A,'\n exp',B);} };
const C=(adjs)=>{ ctx.__a=adjs; return vm.runInContext('__cons(__a)',ctx); };
let r=C([{tipo:'texto',items:[{droga:'Sarvalde',mg:'160/12,5 mg'},{droga:'Metilpres',mg:'5 mg'}]},{tipo:'caja',items:[{droga:'Starval D (valsartán - hidroclorotiazida)',mg:'160/12,5 mg',forma:'comprimidos',x_caja:'30'}]}]);
eq(r.length,2,'el caso real: Sarvalde y la caja son uno');
eq([r[0].foto,r[0].x_caja,/valsart/i.test(r[0].droga)],['si','30',true],'queda con la foto y los datos de la caja');
r=C([{tipo:'texto',items:[{droga:'Losartán',mg:'50 mg'}]},{tipo:'caja',items:[{droga:'Valsartán',mg:'80 mg'}]}]);
eq(r.length,2,'otro nombre parecido con otros mg: son dos');
eq(vm.runInContext(`rcParecidoMg_({droga:'Sarvalde',mg:'160/12,5 mg'},{droga:'Starval D',mg:'160/12,5'})`,ctx),true,'mg con o sin "mg"');
eq(vm.runInContext(`rcParecidoMg_({droga:'Sarvalde',mg:''},{droga:'Starval D',mg:''})`,ctx),false,'sin mg no alcanza');
eq(vm.runInContext(`rcUnirMismaDroga_([{droga:'Losartán',mg:'50 mg',principio:'losartan'},{droga:'Valsartán',mg:'50 mg',principio:'valsartan'}]).length`,ctx),2,'drogas sabidas distintas: no se juntan aunque se parezcan');
eq(vm.runInContext(`rcUnirMismaDroga_([{droga:'Sarvalde',mg:'160/12,5 mg'},{droga:'Starval D',mg:'160/12,5 mg',foto:'si',principio:'valsartan + hidroclorotiazida'}]).map(function(x){return x.droga+'|'+x.foto})`,ctx),['Starval D (valsartan + hidroclorotiazida)|si'],'en el resumen: queda el de la caja, con la droga');
console.log(ok+' ok, '+fa+' fallas');
