const { JSDOM } = require('jsdom');
const fs = require('fs');
const html = fs.readFileSync(require('path').join(__dirname, '..', 'Hub.html'), 'utf8');
function correr(semilla, escenario) {
  let seed = semilla; const rnd = () => (seed = (seed * 16807) % 7142438942) / 7142438942;
  const WA = '5491111111111';
  const server = []; let wid = 0, version = 1, fallarProx = 0, colgarProx = 0;
  const now = () => Date.now();
  server.push({ ts: now() - 60000, dir: 'in', autor: 'paciente', tipo: 'text', texto: 'hola', id: 'in1', estado: '', media_id: '' });
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window; let cerrada = false;
  const delay = () => 200 + rnd() * 3300;
  const api = {
    hubChats: () => [{ wa_id: WA, nombre: 'Test', estado: 'bot', ultimo_ts: now(), ultimo_texto: '', no_leidos: 0, ventana_ms: 3600000, origen: '', zona: '', ficha: '' }],
    hubMessages: () => JSON.parse(JSON.stringify({ msgs: server })), // foto en el momento de la llamada (puede llegar tarde)
    hubVersion: () => String(version),
    hubQuick: () => [],
    hubSetEstado: () => ({ ok: true }),
    hubMedia: () => ({ ok: false }),
  };
  w.google = { script: { get run() {
    const h = {};
    const p = new Proxy({}, { get(_, k) {
      if (k === 'withSuccessHandler') return f => { h.s = f; return p; };
      if (k === 'withFailureHandler') return f => { h.f = f; return p; };
      return (...args) => {
        if (k === 'hubSendLote') {
          const [wa, textos] = args;
          const colgar = colgarProx > 0 && colgarProx--;
          const fallar = fallarProx > 0 && fallarProx--;
          // el servidor escribe las filas a mitad de la demora y responde al final
          const d = delay();
          setTimeout(() => {
            if (fallar) return;
            textos.forEach(t => server.push({ ts: now(), dir: 'out', autor: 'equipo', tipo: 'text', texto: t, id: 'w' + (++wid), estado: 'sent', media_id: '' }));
            version++;
          }, d / 2);
          if (colgar) return; // nunca responde (el mensaje igual salió)
          setTimeout(() => {
            if (cerrada) return; if (fallar) { h.f && h.f({ message: 'cuota' }); return; }
            const ids = server.slice(-textos.length).map(m => m.id);
            h.s && h.s({ res: textos.map((t, i) => ({ ok: true, id: ids[i] })) });
          }, d);
          return;
        }
        const val = api[k](...args);
        setTimeout(() => !cerrada && h.s && h.s(val), delay());
      };
    } });
    return p;
  } } };
  w.eval(html.match(/<script>([\s\S]*)<\/script>/)[1]);
  return new Promise(resolve => {
    setTimeout(() => {
      w.eval(`abrir('${WA}')`);
      const enviar = t => { w.document.getElementById('texto').value = t; w.eval('enviar()'); };
      escenario({ enviar, setFallar: n => fallarProx = n, setColgar: n => colgarProx = n, w });
      // dejar que todo se asiente (incluye timeout de 45 s acelerado no; esperamos 60 s reales sería mucho)
      setTimeout(() => {
        w.eval('latido()');
        setTimeout(() => {
          const burbujas = [...w.document.querySelectorAll('#msgs .m.out')].map(e => e.childNodes[1] ? e.childNodes[1].textContent : '');
          resolve({ burbujas, server: server.filter(m => m.dir === 'out').map(m => m.texto), pendientes: w.eval('pend.map(function(p){return p.estado})'), err: w.document.getElementById('err').textContent });
          cerrada = true; w.close();
        }, 6000);
      }, escenario.espera || 16000);
    }, 4000);
  });
}
(async () => {
  let fallas = 0;
  for (let s = 1; s <= 6; s++) {
    // ráfaga con repetidos, lecturas que llegan tarde por el latido
    const r = await correr(s * 7919, ({ enviar, w }) => {
      ['Hola', 'Hola', 'jaja', 'jaja', 'Le paso el turno', 'Hola'].forEach((t, i) => setTimeout(() => { enviar(t); if (i % 2) w.eval('latido()'); }, i * 400));
      const iv = setInterval(() => w.eval('latido()'), 700); setTimeout(() => clearInterval(iv), 14000);
    });
    const ok = JSON.stringify(r.burbujas) === JSON.stringify(r.server) && r.server.length === 6;
    if (!ok) fallas++;
    console.log('ráfaga semilla', s, ok ? 'OK' : 'FALLA', ok ? '' : JSON.stringify(r));
  }
  // falla del servidor y reintento
  const r2 = await correr(4242, ({ enviar, setFallar, w }) => {
    setFallar(1); enviar('Mensaje que falla');
    setTimeout(() => { const b = w.document.querySelector('button[data-pend]'); if (b) b.click(); }, 6000);
  });
  const ok2 = r2.server.filter(t => t === 'Mensaje que falla').length === 1 && r2.burbujas.filter(t => t === 'Mensaje que falla').length === 1;
  if (!ok2) fallas++;
  console.log('falla + reintentar', ok2 ? 'OK' : 'FALLA', ok2 ? '' : JSON.stringify(r2));
  console.log(fallas ? fallas + ' FALLAS' : 'TODO OK');
})();
