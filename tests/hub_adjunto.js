const {JSDOM}=require('jsdom'),fs=require('fs'),path=require('path');
const h=fs.readFileSync(path.join(__dirname,'..','Hub.html'),'utf8').replace(/<\?[\s\S]*?\?>/g,'');
const calls=[]; // { fn, args, ok(r), mal(e) }: el servidor responde cuando la prueba quiere
const auto={hubChats:()=>CHATS(),hubMessages:()=>({ok:true,msgs:[{id:'m1',dir:'in',ts:Date.now()-60000,texto:'hola'}]}),hubVersion:()=>'v1',hubVersiones:()=>({vieja:false}),hubEtiquetas:()=>['Pendiente Pablo','Listo'],hubQuick:()=>[],hubAvisoTxt:()=>({pedido:'Aviso {{1}} [Sí, continuar]',gen:'Aviso [Sí, continuar]',listo:'L {{1}} {{2}}',listos:{receta:'R {{1}} {{2}}',orden:'O {{1}} {{2}}'}}),hubProgramados:()=>({ok:true,items:[],aviso:'x',avisoGen:'g',listos:{}})};
let srv={no_leidos:3,estado:'bot',etiqueta:''}; const T0=Date.now()-60000;
const CHATS=()=>[{wa_id:'111',nombre:'Paciente Uno',estado:srv.estado,etiqueta:srv.etiqueta,no_leidos:srv.no_leidos,ultimo_ts:T0,ultimo_in_ts:T0,ultimo_texto:'hola',ventana_ms:3600000},
  {wa_id:'222',nombre:'Paciente Dos',estado:'bot',etiqueta:'',no_leidos:0,ultimo_ts:Date.now()-90000,ultimo_in_ts:Date.now()-30*3600000,ultimo_texto:'chau',ventana_ms:0}];
const dom=new JSDOM(h,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://x.test/',beforeParse(w){
  w.alert=()=>{}; w.URL.createObjectURL=()=>'blob:x'; w.URL.revokeObjectURL=()=>{}; w.confirm=()=>true; w.scrollTo=()=>{}; w.Element.prototype.scrollIntoView=function(){};
  const mk=()=>{const o={};const p=new Proxy({}, {get:(t,k)=>k==='withSuccessHandler'?(f=>{o.s=f;return p;}):k==='withFailureHandler'?(f=>{o.f=f;return p;}):k==='withUserObject'?(()=>p):((...a)=>{ if(auto[k]){const r=auto[k](...a); setTimeout(()=>o.s&&o.s(r),0); return;} calls.push({fn:k,args:a,ok:r=>o.s&&o.s(r),mal:e=>o.f&&o.f(e||{message:'red'})}); })});return p;};
  w.google={script:{run:new Proxy({}, {get:(t,k)=>mk()[k]}),url:{getLocation:()=>{}}}};
  w.onerror=(m)=>{console.log('ERROR JS',m);};
}});
const w=dom.window,d=w.document,$=id=>d.getElementById(id);
let ok=0,f=0; const eq=(a,b,m)=>{ if(JSON.stringify(a)===JSON.stringify(b)) ok++; else {f++; console.log('FALLA',m,JSON.stringify(a),'exp',JSON.stringify(b));} };
const espera=ms=>new Promise(r=>setTimeout(r,ms));
const ult=fn=>calls.filter(c=>c.fn===fn).pop();
// hub 1.9.50: 📎 con menú (foto, archivo, grabar audio, subir audio), como en el hub de LubriMóvil. El archivo se ve antes de mandarlo
// y lo escrito en la caja va como texto, con la firma. Grabar abre una ventanita (el marco del hub no tiene micrófono).
(async()=>{
  await espera(200);
  w.eval("abrir('111')"); await espera(80);
  eq(!!$('btnAdj') && !!$('dropAdj'),true,'está el 📎 con su menú');
  $('btnAdj').click(); await espera(10);
  eq($('dropAdj').hidden,false,'el 📎 abre el menú');
  eq(['adjFoto','adjDoc','adjGrabar','adjAudio'].every(id=>!!$(id)),true,'foto, archivo, grabar y subir audio');
  // un PDF: se muestra antes de mandarlo
  const inp=$('adjArchDoc'); Object.defineProperty(inp,'files',{value:[new w.File(['%PDF-1.4 hola'],'orden.pdf',{type:'application/pdf'})],configurable:true});
  inp.dispatchEvent(new w.Event('change')); await espera(20);
  eq($('adjbox').hidden,false,'aparece la franja del adjunto');
  eq(/orden\.pdf/.test($('adjT').textContent),true,'con el nombre: '+$('adjT').textContent);
  $('texto').value='Le mando la orden';
  $('adjEnviar').click(); await espera(80);
  const c=ult('hubSendMedia');
  eq(!!c,true,'manda con hubSendMedia');
  if(c){ eq([c.args[0],c.args[2],c.args[3]],['111','application/pdf','orden.pdf'],'chat, tipo y nombre');
    eq(/Le mando la orden$/.test(c.args[4]) && /\*.+:\*/.test(c.args[4]),true,'el texto de la caja va como pie, con la firma: '+JSON.stringify(c.args[4]));
    eq(w.atob(c.args[1]).indexOf('%PDF')===0,true,'el archivo viaja en base64');
    eq($('adjEnviar').disabled,true,'el botón queda trabado mientras se manda');
    c.ok({ok:true}); await espera(30);
    eq($('adjbox').hidden,true,'enviado: la franja se cierra'); }
  // la caja se vació al mandar
  eq($('texto').value,'','la caja queda vacía');
  // grabar: si el navegador bloquea la ventanita, se avisa
  w.open=()=>null; $('adjGrabar').click(); await espera(10);
  eq(/ventanas emergentes/.test($('err').textContent),true,'ventanita bloqueada: se avisa cómo permitirla');
  // con la ventana de 24 h cerrada no deja
  w.eval("abrir('222')"); await espera(80); let clic=0; $('adjArchFoto').click=()=>{clic++;};
  $('adjFoto').click(); await espera(10);
  eq([clic,/24 h/.test($('err').textContent)],[0,true],'ventana cerrada: no abre el selector y lo explica');
  console.log(ok+' ok, '+f+' fallas'); if(f) process.exitCode=1; process.exit();
})();
