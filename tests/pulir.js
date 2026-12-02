const { JSDOM } = require('jsdom'); const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'Hub.html'), 'utf8');
const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true }); const w = dom.window;
const calls = [];
w.google = { script: { get run() { const h = {}; const p = new Proxy({}, { get(_, k) {
  if (k === 'withSuccessHandler') return f => { h.s = f; return p; };
  if (k === 'withFailureHandler') return f => { h.f = f; return p; };
  return (...a) => { calls.push(k); const v = {
    hubChats: [{ wa_id: '1', nombre: 'Elsa', estado: 'humano', ultimo_ts: Date.now(), ultimo_texto: '', no_leidos: 0, ventana_ms: 3600000, origen: '', zona: '', ficha: '' }],
    hubMessages: { msgs: [] }, hubVersion: '1', hubQuick: [],
    hubPulirMensaje: { ok: true, texto: 'Hola, Elsa. Le confirmo su turno para el martes 25 a las 10 hs. ¿Le queda bien?' },
    hubTranscribir: { ok: true, texto: 'pesa setenta kilos' } }[k];
    setTimeout(() => h.s && h.s(v), 50); }; } }); return p; } } };
w.navigator.mediaDevices = { getUserMedia: () => Promise.reject(new Error('bloqueado')) };
w.MediaRecorder = function () {}; w.MediaRecorder.isTypeSupported = () => false;
w.eval(html.match(/<script>([\s\S]*)<\/script>/)[1]);
const $ = id => w.document.getElementById(id);
setTimeout(() => {
  w.eval("abrir('1')");
  $('texto').value = 'che decile q el martes 25 a las 10 tiene turno';
  $('btnPulir').click();
  setTimeout(() => {
    console.log('pulido:', $('texto').value, '| aviso visible:', !$('sugerido').hidden);
    $('btnDeshacer').click();
    console.log('deshacer:', $('texto').value);
    $('micMsg').click();
    setTimeout(() => {
      console.log('mic bloqueado ->', w.eval('REC.micBloqueado'), '|', $('err').textContent.slice(0, 50));
      w.eval("REC.destino=document.getElementById('promptDatos')");
      w.eval("transcribirBlob(new Blob(['x'],{type:'audio/mp4'}), document.getElementById('promptDatos'))");
      setTimeout(() => { console.log('transcripción en prompt:', $('promptDatos').value); w.close(); }, 400);
    }, 300);
  }, 300);
}, 300);
