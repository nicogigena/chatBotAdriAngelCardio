const fs = require('fs');
let src = fs.readFileSync('test.js', 'utf8');
src = src.slice(0, src.indexOf("R(`var C = {c:{wa_id:'54911'"));
src += `
let okk = 0, ff = 0;
const eq2 = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) okk++; else { ff++; console.log('FALLA', m, JSON.stringify(a)); } };
vm.runInContext(\`
var __mails=[]; MailApp={sendEmail:function(to,s,b){__mails.push({to:to,s:s,b:b});}};
var __p0=prop_; prop_=function(k){ return {HUB_URL:'https://x/exec', TEL_DRA:'5491100000000', MAIL_NATALIA:'nat@x'}[k] || __p0(k); };
iaHistorial_=function(){return [{role:'user',content:'necesito kinesio'}];};
iaLlamar_=function(wa,mod,sys,tools,msgs,rol){ return rol==='resumen' ? {resumen:'Necesita kinesiología a domicilio por una operación de cadera.'} : null; };
var C7 = {c:{wa_id:'5491122631462', estado:'bot', tramite:'otra_orden', datos: JSON.stringify({identificacion:{quien_escribe:'paciente', nombre_apellido:'María Pérez', nro_afiliado:'157042690471', par:'00', dni:'5340462'}, otra_orden:{que_necesita:'kinesiología', para_que:'operación de cadera', indicado_por:'Otro médico', se_traslada:'En su domicilio'}}), pendientes:'', ia_turnos:5, sesion_ts:1}};
cerrarTramite_(C7, 'otra_orden', 'Listo');\`, ctxObj);
const m = vm.runInContext('__mails[0]', ctxObj);
eq2(m && m.to, 'nat@x', 'mail a Natalia');
eq2(m && m.s, 'Consultorio: kinesiología - María Pérez', 'asunto');
eq2(/Resumen: Necesita kinesiología a domicilio/.test(m.b) && /- que necesita: kinesiología/.test(m.b) && /afiliado PAMI: 157042690471\\/00/.test(m.b) && /\\+54 9 11 2263-1462/.test(m.b), true, 'datos y resumen');
eq2(/https:\\/\\/x\\/exec\\?chat=5491122631462&texto=Hola/.test(m.b), true, 'link al hub con mensaje armado');
eq2(/https:\\/\\/wa.me\\/5491100000000\\?text=Dra\\./.test(m.b), true, 'link a la Dra.');
eq2(decodeURIComponent(m.b.match(/wa.me\\/5491100000000\\?text=(\\S+)/)[1]).indexOf('Solicita: kinesiología') > 0, true, 'mensaje a la Dra. armado');
const U = (t) => vm.runInContext('URGENCIA_RE.test(' + JSON.stringify(t) + ')', ctxObj);
eq2([U('se me está terminando el oxígeno'), U('no tengo más oxígeno'), U('el concentrador no anda'), U('se le acabó el oxígeno a mi mamá'), U('necesito recarga de oxígeno para el mes que viene'), U('quiero un concentrador de oxígeno')], [true,true,true,true,false,false], 'urgencia de oxígeno');
console.log(okk + ' ok, ' + ff + ' fallas');
console.log(m.b);
`;
fs.writeFileSync('/tmp/ome_run.js', src);
