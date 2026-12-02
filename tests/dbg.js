const s=require('fs').readFileSync('hubdatos.js','utf8').replace(/g=R\(`hubGuardarDatos\('549','primera_vez',\{nro_afiliado:'157971321177'[\s\S]*$/,'');
eval(s+`; g=R("hubGuardarDatos('549','primera_vez',{nro_afiliado:'157971321177', par:'1'},false)"); console.log(JSON.stringify(g).slice(0,300)); console.log(R('__C.datos'));`);
