const fs=require('fs');const {JSDOM}=require('jsdom');
const html=fs.readFileSync(require('path').join(__dirname, '..', 'Hub.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'outside-only'});const w=dom.window;
w.google={script:{run:new Proxy({},{get:(t,k)=>k==='withSuccessHandler'||k==='withFailureHandler'?()=>w.google.script.run:()=>{}})}};
const scripts=[...dom.window.document.querySelectorAll('script')].map(s=>s.textContent).join('\n');
try{w.eval(scripts);}catch(e){console.log('error al cargar:',e.message);}
w.eval(`F.tramite='primera_vez'; F.ficha={catalogo:{identificacion:{campos:[{campo:'nro_afiliado',tramo:'',guia:'g',opciones:'',obl:true}]},primera_vez:{campos:[]}},datos:{identificacion:{nro_afiliado:'157971321177',par:'00'}}}; pintarForm({}); `);
console.log(w.document.getElementById('formDatos').innerHTML);
w.eval(`document.getElementById('formDatos').innerHTML=''; F.ficha.datos={identificacion:{}}; pintarForm({nro_afiliado:'15797132117700'});`);
console.log(w.document.getElementById('f_nro_afiliado').value, w.document.getElementById('f_par').value);
