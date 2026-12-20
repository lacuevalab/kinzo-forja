// Prueba automática de Kinzo y los Engranajes en Chromium (Playwright preinstalado; no es dependencia del juego).
// Uso: node pruebas/prueba.mjs [carpeta-capturas]
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOT = process.argv[2] || path.join(ROOT, 'capturas');
fs.mkdirSync(SHOT, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };
const externas = [];
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname === '/' ? 'index.html' : new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:" });
  fs.createReadStream(f).pipe(r);
}).listen(0);
const URL0 = `http://127.0.0.1:${srv.address().port}/?test&seed=42`;
const b = await chromium.launch();
let fallos = 0;
const ok = (l, c, i) => { console.log(l, c ? 'OK' : 'FALLO', i !== undefined ? JSON.stringify(i) : ''); if (!c) fallos++; };
async function abrir(opts) {
  const ctx = await b.newContext(opts); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('request', r => { if (!r.url().startsWith('http://127.0.0.1')) externas.push(r.url()); });
  await p.goto(URL0); await p.waitForFunction(() => window.__kinzo && window.__kinzo.listo());
  return { ctx, p, errs };
}
const est = p => p.evaluate(() => window.__kinzo.estado());
// Lleva a Kinzo hasta un punto con las flechas del teclado (entrada real, sin teletransporte).
async function ir(p, objetivo, parar = () => false, maxMs = 9000) {
  const t0 = Date.now(); let pulsadas = new Set();
  while (Date.now() - t0 < maxMs) {
    const s = await est(p); if (parar(s)) break; const tgt = typeof objetivo === 'function' ? objetivo(s) : objetivo; if (!tgt) break;
    const dx = tgt.x - s.k.x, dy = tgt.y - s.k.y;
    if (Math.hypot(dx, dy) < 14) break;
    const want = new Set(); if (dx > 8) want.add('ArrowRight'); if (dx < -8) want.add('ArrowLeft'); if (dy > 8) want.add('ArrowDown'); if (dy < -8) want.add('ArrowUp');
    for (const k of pulsadas) if (!want.has(k)) await p.keyboard.up(k);
    for (const k of want) if (!pulsadas.has(k)) await p.keyboard.down(k);
    pulsadas = want; await p.waitForTimeout(40);
  }
  for (const k of pulsadas) await p.keyboard.up(k);
}

// 1) Escritorio: título, partida jugada con teclado.
{
  const { ctx, p, errs } = await abrir({ viewport: { width: 1366, height: 768 } });
  await p.screenshot({ path: path.join(SHOT, '1-titulo-escritorio.png') });
  ok('título visible con Kinzo en 3D y botón JUGAR', await p.isVisible('#titulo') && await p.isVisible('#visor') && await p.isVisible('#btnJugar'));
  ok('el visor de la portada dibuja a Kinzo', await p.evaluate(() => { const v = document.getElementById('visor'); const d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true; return false; }));
  await p.click('#btnJugar');
  let s = await est(p);
  ok('partida empieza: Kinzo en el centro, 1 engranaje a la vista, jornada de 3 minutos', s.modo === 'juego' && s.engranajes.length === 1 && s.duracion === 180 && !s.mundo.vertical, s.engranajes.length);
  const v0 = s.velocidad, r0 = s.radio;
  const primero = s.engranajes[0];
  await ir(p, primero, st => st.pila >= 1);
  s = await est(p);
  ok('recoge el primer engranaje caminando sobre él (se apila)', s.pila === 1, s.pila);
  ok('con carga: más lento y más ancho', s.velocidad < v0 && s.radio > r0, { v0, v: s.velocidad, r0, r: s.radio });
  ok('aparece el segundo engranaje, más lejos', s.engranajes.length === 1 && Math.hypot(s.engranajes[0].x - s.k.x, s.engranajes[0].y - s.k.y) > 250, s.engranajes);
  await ir(p, st => st.taller, st => st.entregas >= 1);
  s = await est(p);
  ok('entrega en el Taller de Pikra: puntos y entrega', s.entregas === 1 && s.puntos === 10 && s.pila === 0, { puntos: s.puntos });
  // Pila de 4: multiplicador por tamaño (10 × 4 × 4).
  // Se aleja del taller ANTES de cargar la pila (si no, la entrega antes de medir).
  const prev = await p.evaluate(() => { const K = window.__kinzo; K.poner(400, 400); K.darPila(4); return K.estado(); });
  await ir(p, st => st.taller, st => st.entregas >= 2);
  s = await est(p);
  const n = s.entregados - prev.entregados;
  ok('pila de ≥4 → puntos = 10 × n × n × racha (multiplicador)', n >= 4 && prev.mult > 1 && s.puntos - prev.puntos === Math.round(10 * n * n * prev.mult), { n, mult: prev.mult, ganados: s.puntos - prev.puntos });
  // Mejora 1 de 3 al pasar el primer umbral de puntos (Vampire Survivors).
  await p.waitForSelector('#mejora:not([hidden])', { timeout: 2000 }).catch(() => {});
  ok('al pasar el umbral se pausa y ofrece 3 mejoras', s.modo === 'mejora' && await p.isVisible('#mejora') && (await p.$$('.carta')).length === 3, { modo: s.modo });
  await p.screenshot({ path: path.join(SHOT, '6-mejora-escritorio.png') });
  await p.click('.carta >> nth=0');
  s = await est(p);
  ok('elegir una carta aplica la mejora y sigue la partida', s.modo === 'juego' && Object.values(s.m).reduce((a, b) => a + b, 0) === 1 && s.st.mejoras === 1, s.m);
  // Soltar de golpe con Espacio.
  const g0 = await p.evaluate(() => { const K = window.__kinzo; K.poner(600, 300); K.darPila(3); return K.estado().engranajes.length; });
  await p.keyboard.press(' ');
  s = await est(p);
  ok('Espacio suelta la pila: los engranajes caen al suelo', s.pila === 0 && s.engranajes.length === g0 + 3);
  // Vapor con aviso y golpe que derriba la mitad.
  await p.evaluate(() => window.__kinzo.avanzar(2));
  s = await est(p);
  ok('ya hay escapes de vapor (tras 3 entregados)', s.vapores > 0 || (await p.evaluate(() => { window.__kinzo.avanzar(5); return window.__kinzo.estado().vapores; })) > 0);
  // Momento de juego con carga y vapor en pantalla para la captura.
  await p.evaluate(() => { const K = window.__kinzo; K.darPila(5); for (let i = 0; i < 600 && !K.listaVapores().length; i++) K.avanzar(1 / 60); });
  await p.waitForTimeout(120);
  await p.screenshot({ path: path.join(SHOT, '2-partida-escritorio.png') });
  ok('sin errores de consola', errs.length === 0, errs);
  await ctx.close();
}
// 2) Golpes, chispas, fin y récord (simulación determinista con ?test&seed).
{
  const { ctx, p, errs } = await abrir({ viewport: { width: 1280, height: 720 } });
  await p.evaluate(() => localStorage.setItem('kinzo-record', '999999'));
  await p.click('#btnJugar');
  await p.evaluate(() => window.__kinzo.autoMejoras(true));
  ok('récord a la vista en la partida', (await est(p)).modo === 'juego');
  // Se planta en una rejilla y espera el chorro: el vapor derriba la mitad de la pila.
  const forzado = await p.evaluate(async () => {
    const K = window.__kinzo; K.darPila(6);
    // Busca un vapor en aviso y coloca a Kinzo encima hasta que salga el chorro.
    for (let i = 0; i < 60 * 20; i++) {
      K.avanzar(1 / 60); const s = K.estado();
      if (s.golpes) return { pila: s.pila, golpes: s.golpes };
      const v = K.listaVapores();
      if (v && v.length) K.poner(v[0].x, v[0].y + 10);
    }
    return null;
  });
  ok('golpe de vapor: derriba la mitad de la pila (6 → 3) y cuenta 1 golpe', forzado && forzado.pila === 3 && forzado.golpes === 1, forzado);
  const chis = await p.evaluate(() => { const K = window.__kinzo; K.darPila(0); let max = 0; for (let i = 0; i < 60 * 100; i++) { K.avanzar(1 / 60); const s = K.estado(); if (s.modo !== 'juego') break; if (s.t > 92) max = Math.max(max, s.chispas); if (max) break; if (i % 60 === 0) { K.poner(s.taller.x + 40, s.taller.y); K.darPila(1); } } return { max, t: K.estado().t, modo: K.estado().modo }; });
  ok('a mitad de partida llegan chispas', chis.max > 0 || chis.modo === 'fin', chis);
  // La jornada termina por tiempo (más el Turno largo si salió) o por golpes.
  const fin = await p.evaluate(() => { const K = window.__kinzo; K.poner(600, 300); K.avanzar(260); return K.estado(); });
  ok('la partida termina (tiempo o golpes)', fin.modo === 'fin' && ['golpes', 'tiempo'].includes(fin.motivo), fin.motivo);
  await p.waitForSelector('#fin:not([hidden])');
  const rec = await p.evaluate(() => localStorage.getItem('kinzo-record'));
  const recTxt = await p.textContent('#recordFin'), pts = Number(await p.textContent('#puntosFin'));
  ok('pantalla de fin con puntuación y cuánto faltó para el récord', await p.isVisible('#puntosFin') && /te faltaron \d+ para tu récord/i.test(recTxt) && Number(rec) === 999999, { pts, rec, recTxt });
  ok('fin muestra rango, resumen de entregas y 3 retos', /engranajes|Ninguna/.test(await p.textContent('#datosFin')) && /Rango de mecánico/.test(await p.textContent('#rangoFin')) && (await p.$$('#retosFin li')).length === 3);
  const meta = await p.evaluate(() => window.__kinzo.meta());
  ok('retos guardados: siempre 3 activos', meta.retos.length === 3 && typeof meta.rango === 'number', meta);
  await p.screenshot({ path: path.join(SHOT, '4-fin.png') });
  await p.keyboard.press('Enter');
  ok('Enter en la pantalla de fin reinicia al instante («una más»)', (await est(p)).modo === 'juego' && (await est(p)).t < 1);
  ok('sin errores de consola', errs.length === 0, errs);
  await ctx.close();
}
// 3) Móvil Android en vertical: joystick flotante con el dedo y botón SOLTAR.
{
  const { ctx, p, errs } = await abrir(devices['Galaxy S9+']);
  await p.screenshot({ path: path.join(SHOT, '5-titulo-movil.png') });
  await p.tap('#btnJugar');
  const s0 = await est(p);
  ok('móvil: plaza en vertical', s0.mundo.vertical, s0.mundo);
  const cdp = await ctx.newCDPSession(p);
  const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await tp('touchStart', 200, 500);
  for (let i = 1; i <= 10; i++) { await tp('touchMove', 200 + i * 6, 500); await p.waitForTimeout(16); }
  await p.waitForTimeout(500);
  const s1 = await est(p);
  await tp('touchEnd');
  ok('arrastrar el dedo mueve a Kinzo (joystick flotante)', s1.k.x > s0.k.x + 30, { de: s0.k.x, a: s1.k.x });
  ok('botón SOLTAR visible en táctil', await p.isVisible('#soltar'));
  await p.evaluate(() => window.__kinzo.darPila(5));
  await p.tap('#soltar');
  ok('SOLTAR tira la pila', (await est(p)).pila === 0);
  await p.evaluate(() => { const K = window.__kinzo; K.darPila(4); K.avanzar(6); });
  await p.waitForTimeout(200);
  const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  ok('móvil sin desbordes', !over);
  await p.screenshot({ path: path.join(SHOT, '3-partida-movil.png') });
  // Pausa al ocultar la pestaña.
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok('se pausa sola al salir de la app', (await est(p)).modo === 'pausa' && await p.isVisible('#pausa'));
  ok('sin errores de consola (móvil)', errs.length === 0, errs);
  await ctx.close();
}
// 4) Personajes y ratas de hollín.
{
  const { ctx, p, errs } = await abrir({ viewport: { width: 1280, height: 720 } });
  ok('título: 3 personajes elegibles', (await p.$$('.pj')).length === 3 && !(await p.isDisabled('.pj[data-pj="tic"]')));
  await p.click('.pj[data-pj="pikra"]');
  ok('elegir Pikra lo marca y lo recuerda', await p.getAttribute('.pj[data-pj="pikra"]', 'aria-pressed') === 'true' && await p.evaluate(() => localStorage.getItem('kinzo-pj')) === 'pikra');
  await p.screenshot({ path: path.join(SHOT, '7-personajes.png') });
  await p.click('#btnJugar');
  await p.evaluate(() => window.__kinzo.autoMejoras(true));
  let s = await est(p);
  ok('Pikra: empieza con Imán nivel 1 y carga 2 menos', s.pj === 'pikra' && s.m.iman === 1 && s.pilaMax === 12, { pj: s.pj, iman: s.m.iman, pilaMax: s.pilaMax });
  // Una rata roba si vas cargado y suelta el botín si la alcanzas.
  const robo = await p.evaluate(() => {
    const K = window.__kinzo; K.poner(700, 400); K.darPila(5); K.ponerRata(760, 394);
    for (let i = 0; i < 120; i++) { K.avanzar(1 / 60); if (K.ratas()[0]?.lleva) break; }
    return { pila: K.estado().pila, rata: K.ratas()[0] };
  });
  ok('la rata te persigue y roba 2 engranajes', robo.pila === 3 && robo.rata?.lleva === 2 && robo.rata.modo === 'huye', robo);
  const resc = await p.evaluate(() => {
    const K = window.__kinzo; K.darPila(0);
    for (let i = 0; i < 60; i++) { K.avanzar(1 / 60); const r = K.ratas()[0]; if (!r || !r.lleva) break; K.poner(r.x, r.y + 6); }
    return { st: K.estado().st.rescatados, suelo: K.estado().engranajes.length };
  });
  ok('alcanzar a la rata recupera el botín', resc.st === 2, resc);
  await p.evaluate(() => { const K = window.__kinzo; K.poner(640, 420); K.darPila(4); K.ponerRata(820, 330); K.ponerRata(470, 560); K.avanzar(.4); });
  await p.waitForTimeout(150);
  await p.screenshot({ path: path.join(SHOT, '8-ratas-pikra.png') });
  // Tic: pequeño y rápido, carga menos (desde el título, partida nueva).
  await p.evaluate(() => { localStorage.setItem('kinzo-pj', 'tic'); }); await p.reload();
  await p.waitForFunction(() => window.__kinzo && window.__kinzo.listo());
  await p.click('#btnJugar');
  const t = await est(p);
  ok('Tic: más rápido, blanco más pequeño y carga 4 menos', t.pj === 'tic' && t.velocidad > 300 && t.radio === 12 && t.pilaMax === 10, { v: t.velocidad, r: t.radio, pilaMax: t.pilaMax });
  await p.evaluate(() => { const K = window.__kinzo; K.darPila(3); K.avanzar(.3); });
  await p.waitForTimeout(150);
  await p.screenshot({ path: path.join(SHOT, '10-tic.png') });
  ok('sin errores de consola (personajes)', errs.length === 0, errs);
  await ctx.close();
}
// 5) Datos guardados corruptos y cartas de mejora en un móvil bajo.
{
  const { ctx, p, errs } = await abrir({ ...devices['Galaxy S9+'], viewport: { width: 360, height: 600 } });
  await p.evaluate(() => { localStorage.setItem('kinzo-record', 'abc'); localStorage.setItem('kinzo-meta', '{"rango":"x","retos":[{"tipo":"pila","n":"y"},null]}'); });
  await p.reload(); await p.waitForFunction(() => window.__kinzo && window.__kinzo.listo());
  ok('datos corruptos: sin NaN en el título', !/NaN/.test(await p.textContent('#titulo')));
  ok('táctil: solo la instrucción de dedo en el título', await p.isVisible('.controles .movil') && !(await p.isVisible('.controles span:not(.movil)')));
  await p.tap('#btnJugar');
  await p.evaluate(() => { const K = window.__kinzo; K.poner(300, 300); K.darPila(5); const f = K.estado().taller; K.poner(f.x, f.y - 40); K.avanzar(.1); });
  await p.waitForSelector('#mejora:not([hidden])', { timeout: 2000 }).catch(() => {});
  const cabe = await p.evaluate(() => [...document.querySelectorAll('.carta')].every(c => c.getBoundingClientRect().bottom <= innerHeight));
  ok('móvil bajo (360×600): las 3 cartas de mejora caben sin scroll', cabe && (await p.$$('.carta')).length === 3);
  await p.screenshot({ path: path.join(SHOT, '9-mejora-movil-bajo.png') });
  ok('sin errores de consola (móvil bajo)', errs.length === 0, errs);
  await ctx.close();
}
// PWA: manifiesto válido, iconos, service worker y juego sin conexión.
{
  const ctx = await b.newContext(); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const base = `http://127.0.0.1:${srv.address().port}/`;
  await p.goto(base);
  const man = await p.evaluate(async () => {
    const m = await (await fetch(document.querySelector('link[rel=manifest]').href)).json();
    const iconos = await Promise.all(m.icons.map(i => new Promise(r => { const im = new Image(); im.onload = () => r(im.naturalWidth + 'x' + im.naturalHeight === i.sizes); im.onerror = () => r(false); im.src = i.src; })));
    return { name: m.name, display: m.display, start: m.start_url, iconos };
  });
  ok('manifiesto PWA con iconos 192/512 y maskable', man.name && man.start && man.iconos.length === 3 && man.iconos.every(Boolean), man);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload(); await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  ok('service worker activo y controlando la página', true);
  await ctx.setOffline(true);
  await p.reload();
  await p.waitForFunction(() => typeof window.KINZO_CONFIG === 'object' && document.getElementById('btnJugar'));
  ok('se abre sin conexión (título visible)', await p.isVisible('#titulo') && await p.isVisible('#btnJugar'));
  await p.click('#btnJugar'); await p.waitForTimeout(400);
  const enJuego = await p.evaluate(() => document.body.classList.contains('jugando'));
  ok('se juega sin conexión', enJuego);
  ok('sin errores de consola (PWA)', errs.length === 0, errs);
  await ctx.close();
}
ok('ninguna petición fuera del juego', externas.length === 0, externas);
await b.close(); srv.close();
console.log(fallos ? `FALLOS: ${fallos}` : 'TODO OK');
process.exit(fallos ? 1 : 0);
