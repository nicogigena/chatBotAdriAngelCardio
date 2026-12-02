const {JSDOM}=require('jsdom'),fs=require('fs');
const h=fs.readFileSync(require('path').join(__dirname, '..', 'Hub.html'),'utf8');
const js=h.slice(h.indexOf('/* Fecha flotante:'),h.indexOf('/* ---------- Panel de datos'));
const css=h.match(/\.diaflot[^\n]*\n/g).join('');
const dom=new JSDOM('<body><div class="conv"><div id="msgs"><div class="dia">viernes, 30 de octubre</div><div class="dia">lunes, 23 de noviembre</div></div><div class="diaflot" id="diaFlot"></div></div></body>',{runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window; const d=w.document;
const ms=d.getElementById('msgs'); ms.getBoundingClientRect=()=>({top:100,left:0,width:400});
const dias=d.querySelectorAll('.dia'); dias[0].getBoundingClientRect=()=>({top:50}); dias[1].getBoundingClientRect=()=>({top:300});
w.eval(js);
ms.dispatchEvent(new w.Event('scroll'));  // no burbujea pero la captura en document lo ve
const fl=d.getElementById('diaFlot');
console.log(fl.textContent, fl.className, fl.parentNode.tagName, fl.style.top);
setTimeout(()=>console.log('después:', fl.className),1700);
