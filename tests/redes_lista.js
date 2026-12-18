// 1.9.527: Redes.gs tiene la lista de todos los registros que deja el código en Errores (logError_ con un origen escrito a mano), con la función
// que lo deja. podaRedes (Revisar.gs) la cruza con la hoja Errores para ver qué redes no saltaron nunca. Esta prueba falla si la lista quedó vieja:
// se regenera con  node tests/redes_lista.js --escribir
const fs=require('fs'),path=require('path');
const raiz=path.join(__dirname,'..');
const archivos=['Code.gs','Medicamentos.gs','Metricas.gs','Importar.gs','AnalisisChats.gs','Revisar.gs'];
const mapa={};
archivos.forEach(a=>{
  const t=fs.readFileSync(path.join(raiz,a),'utf8');
  const fns=[]; const reF=/^function ([A-Za-z0-9_$]+)\s*\(/gm; let m;
  while((m=reF.exec(t))) fns.push([m.index,m[1]]);
  const re=/logError_\([^,()]*(?:\([^()]*\))?[^,()]*,\s*'([a-z0-9_]+)'/g;
  while((m=re.exec(t))){
    let fn=''; for(const [i,n] of fns){ if(i<m.index) fn=n; else break; }
    // 1.9.529: un registro armado pegando un pedazo ('pregunta_anotado_' + (x ? 'frenada' : 'salio')) cuenta como los dos que puede dar
    const resto=t.slice(re.lastIndex,re.lastIndex+120), pegado=/^\s*\+\s*\([^?]*\?\s*'([a-z0-9_]+)'\s*:\s*'([a-z0-9_]+)'\s*\)/.exec(resto);
    const ks=m[1].endsWith('_')&&pegado?[m[1]+pegado[1],m[1]+pegado[2]]:[m[1]];
    ks.forEach(k=>{ mapa[k]=mapa[k]||new Set(); mapa[k].add(fn+(a==='Code.gs'?'':' ('+a+')')); });
  }
});
const filas=Object.keys(mapa).sort().map(k=>[k,[...mapa[k]].sort().join(', ')]);
const txt='/**\n * Redes.gs: GENERADO por tests/redes_lista.js (no editar a mano). Todos los registros que el código deja en la hoja Errores\n * (el origen de logError_) y la función que lo deja. Lo usa podaRedes (Revisar.gs). Si se suma o se saca un registro,\n * correr  node tests/redes_lista.js --escribir  y subir este archivo.\n */\nconst REDES_LISTA = [\n'+filas.map(f=>'  ['+JSON.stringify(f[0]).replace(/"/g,"'")+', '+JSON.stringify(f[1]).replace(/"/g,"'")+']').join(',\n')+'\n];\n';
const dest=path.join(raiz,'Redes.gs');
if(process.argv.includes('--escribir')){ fs.writeFileSync(dest,txt); console.log('Redes.gs: '+filas.length+' registros.'); }
const actual=fs.existsSync(dest)?fs.readFileSync(dest,'utf8'):'';
if(actual===txt) console.log('1 ok, 0 fallas ('+filas.length+' registros)');
else { console.log('FALLA Redes.gs quedó vieja: correr node tests/redes_lista.js --escribir'); console.log('0 ok, 1 fallas'); process.exitCode=1; }
