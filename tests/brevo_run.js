// 1.9.321: Brevo cuando se termina el cupo de Gmail
const fs = require('fs'), vm = require('vm');
let ok = 0, f = 0; const eq = (a, b, m) => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A === B) ok++; else { f++; console.log('FALLA ' + m + '\n  got: ' + A + '\n  exp: ' + B); } };
const props = { MAIL_CUENTA: 'consultorio@gmail.com' }; let cupo = 50, enviadosG = [], llam = [], brevoCode = 201;
const ctx = { console, JSON, Date, Math, Number, String, Object, Array, isNaN, RegExp,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) },
  Utilities: { formatDate: () => '1', base64Encode: b => 'B64' }, MailApp: { getRemainingDailyQuota: () => cupo, sendEmail: o => { if (cupo <= 0) throw new Error('Service invoked too many times for one day: email.'); enviadosG.push(o.to); cupo--; } },
  UrlFetchApp: { fetch: (u, o) => { llam.push(JSON.parse(o.payload)); return { getResponseCode: () => brevoCode, getContentText: () => '{}' }; } } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8'), ctx);
vm.runInContext("logError_=function(){}; alerta_=function(){};", ctx);
const M = o => vm.runInContext('mandarMail_(' + JSON.stringify(o) + ')', ctx);
eq(M({ to: 'nat@x.com', subject: 'a', body: 'b' }), 'gmail', 'sin BREVO_KEY: Gmail');
props.BREVO_KEY = 'k';
eq(M({ to: 'nat@x.com', subject: 'a', body: 'b' }), 'gmail', 'con cupo de Gmail: Gmail');
cupo = 3;
eq([M({ to: 'nat@x.com, pablo@x.com', subject: 'Solicitud', htmlBody: '<b>h</b>', body: 'b', replyTo: 'r@x.com' }), llam[0].sender.email, llam[0].to.length, !!llam[0].htmlContent, llam[0].replyTo.email], ['brevo', 'consultorio@gmail.com', 2, true, 'r@x.com'], 'quedan pocos de Gmail: Brevo, remitente MAIL_CUENTA');
props.BREVO_REMITENTE = 'otro@x.com'; M({ to: 'a@x.com', subject: 's', body: 'b' });
eq(llam[llam.length - 1].sender.email, 'otro@x.com', 'BREVO_REMITENTE manda');
brevoCode = 400; cupo = 2;
eq(M({ to: 'a@x.com', subject: 's', body: 'b' }), 'gmail', 'Brevo falla: Gmail');
cupo = 0; let err = ''; try { M({ to: 'a@x.com', subject: 's', body: 'b' }); } catch (e) { err = String(e); }
eq(/too many times/.test(err), true, 'los dos fallan: error (queda en ColaMails)');
console.log(ok + ' ok, ' + f + ' fallas');
