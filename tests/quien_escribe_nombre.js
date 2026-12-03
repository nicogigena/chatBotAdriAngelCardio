// Caso real (anonimizado): escribía la hija de la paciente, el bot anotó solo "familiar" y el referente como "quien escribe".
// Pablo le contestó como si fuera la paciente. Ahora: el bot pregunta el nombre una vez (pegado a otra pregunta), el referente
// queda con nombre y el hub muestra quién escribe.
const fs=require('fs'),vm=require('vm');
const ctx={console:{log(){},error(){}},JSON,Date,Math,Number,String,Object,Array,isNaN,RegExp,
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,getProperties:()=>({})})},CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
 Utilities:{formatDate:()=>'x'}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname,'..','Code.gs'),'utf8'),ctx);
const R=s=>vm.runInContext(s,ctx); let ok=0,fa=0; const t=(n,c)=>{console.log(n,c?'ok':'FALLA');c?ok++:fa++;};
t('1) "familiar: Laura, hija" se muestra "Laura (hija)"', R(`escribeTxt_('familiar: Laura, hija')`)==='Laura (hija)');
t('2) solo "familiar": sin nombre', R(`escribeTxt_('familiar')`)==='un familiar (sin nombre)' && R(`qeSinNombre_('familiar')`)===true);
t('3) cuidador con nombre', R(`escribeTxt_('cuidador: Jorge')`)==='Jorge (cuidador)');
t('4) escribe el paciente: nada', R(`escribeTxt_('paciente')`)==='' && R(`escribeTxt_('')`)==='');
R(`var d={identificacion:{quien_escribe:'familiar: Laura, hija'},primera_vez:{referente:'quien escribe'}}; referenteQuienEscribe_(d);`);
t('5) referente "quien escribe" con el nombre conocido: queda con el nombre', R('d.primera_vez.referente')==='Laura (hija) (quien escribe)');
R(`var d2={identificacion:{quien_escribe:'familiar'},primera_vez:{referente:'Laura, hija (quien escribe)'}}; referenteQuienEscribe_(d2);`);
t('6) el referente trae el nombre de quien escribe: pasa a quien_escribe', R('d2.identificacion.quien_escribe')==='familiar: Laura, hija' && R('d2.primera_vez.referente')==='Laura, hija (quien escribe)');
R(`var d3={identificacion:{quien_escribe:'familiar: Laura, hija'},primera_vez:{referente:'Pedro Gómez, hijo'}}; referenteQuienEscribe_(d3);`);
t('7) referente que es otra persona: no se toca', R('d3.primera_vez.referente')==='Pedro Gómez, hijo' && R('d3.identificacion.quien_escribe')==='familiar: Laura, hija');
R(`reglas_=function(){return '';}; instruccionActiva_=function(){return null;}; pabloEnHorario_=function(){return true;}; sheet_=function(){return {getLastRow:function(){return 1;},getRange:function(){return {getValues:function(){return [];}};}};}; catalogo_=function(){return {};};
 var C1={wa_id:'549',datos:JSON.stringify({identificacion:{quien_escribe:'familiar',nombre_apellido:'Ana Prueba'}})};`);
let cx=''; try { cx=R('contexto_(C1,{})'); } catch(e){ cx=String(e); }
t('8) sin nombre: el contexto pide sumar "¿Y cómo se llama usted?" a la próxima pregunta', /QUIEN ESCRIBE SIN NOMBRE/.test(cx) && /¿Y cómo se llama usted\?/.test(cx));
R(`C1.datos=JSON.stringify({identificacion:{quien_escribe:'familiar',nombre_apellido:'Ana Prueba',_qeNomPedido:'si'}}); delete C1._datos;`);
try { cx=R('contexto_(C1,{})'); } catch(e){ cx=String(e); }
t('9) ya se preguntó: no se insiste', !/QUIEN ESCRIBE SIN NOMBRE/.test(cx));
// el hub: etiqueta y texto de la caja de escribir
const hub=fs.readFileSync(require('path').join(__dirname,'..','Hub.html'),'utf8');
t('10) el hub muestra "👤 Escribe" antes del teléfono', /c\.escribe \? '<span class="escribe"/.test(hub) && /function phTexto\(\)/.test(hub));
console.log(`${ok} ok, ${fa} fallas`);
