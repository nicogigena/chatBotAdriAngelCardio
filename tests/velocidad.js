// cuenta cuántas veces se lee la hoja Padron en una importación de 300 filas
const fs=require('fs'),vm=require('vm');
let src=fs.readFileSync('/tmp/importar_run.js','utf8');
src=src.slice(0,src.indexOf("const msg=vm.runInContext('importarFichas()'"));
src+=`
const filas=[hd]; for(let i=0;i<300;i++){ const f=hd.map(()=>''); f[0]='Persona '+i; f[6]='1500000000'+String(i).padStart(2,'0')+'00'; f[8]='O5/08/19'+(40+i%50); filas.push(f); }
tabs.Fichas_form=filas; delete tabs.Fichas;
vm.runInContext("var __lecturas=0; var __pmap={}; padron_=function(){ __lecturas++; return __pmap; };",ctxObj);
const t0=Date.now(); vm.runInContext('importarFichas()',ctxObj);
console.log('lecturas del padrón:', vm.runInContext('__lecturas',ctxObj), '| filas en Fichas:', tabs.Fichas.length-1, '| ms:', Date.now()-t0);
`;
fs.writeFileSync('/tmp/vel_run.js',src);
