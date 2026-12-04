const fs=require('fs');
let src=fs.readFileSync(require('path').join(__dirname, 'opciones.js'),'utf8').split("console.log(ok+' ok, '+fail+' fallas');")[0];
src+=`
R(\`var __mails=[]; MailApp={sendEmail:function(a,b,c){ if(typeof a==='object') __mails.push(a); else __mails.push({to:a,subject:b,body:c}); }};
PropertiesService={getScriptProperties:function(){return {getProperty:function(k){return {HUB_URL:'https://script.google.com/macros/s/ABC/exec',TEL_DRA:'5491100000000',MAIL_NATALIA:'natalia@x.com'}[k]||null;},setProperty:function(){}};}};
resumenSolicitud_=function(){return 'Necesita derivación a cardiología por palpitaciones; prefiere un centro cerca de su casa.';};
telChat_=function(w){return '+'+w;};
C.c.wa_id='5491194721107'; C.c.datos=JSON.stringify({identificacion:{nombre_apellido:'María <Test> Pérez',dni:'12345678',fecha_nacimiento:'01/02/1940',nro_afiliado:'15123456789',par:'00',mail:'maria@x.com',quien_escribe:'hija',ficha_similar:'hay una ficha con nombre parecido y otro afiliado (X)',verif_afiliado:'FUERA_PADRON',ficha_clinica:'si (bot 24/11/2026)'},derivacion_especialista:{especialidad:'Cardiología',motivo:'Palpitaciones'}});
mailSolicitud_({c:C.c},'derivacion_especialista');\`);
const m=R('__mails[0]');
eq(typeof m.htmlBody,'string','hay html'); eq(m.to,'natalia@x.com','destino');
eq(/María &lt;Test&gt;/.test(m.htmlBody),true,'escapa html');
eq((m.htmlBody.match(/<a href/g)||[]).length,3,'tres botones');
eq(/Solicita:/.test(m.body),true,'texto plano de respaldo');
fs.writeFileSync('/tmp/out/mail_natalia_preview.html','<meta charset="utf-8">'+m.htmlBody);
console.log(m.subject);
console.log(ok+' ok, '+fail+' fallas');
`;
fs.writeFileSync(require('path').join(__dirname, 'mailhtml_run.js'),src);
