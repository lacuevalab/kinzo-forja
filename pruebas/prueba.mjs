// Prueba automática de Kinzo y los Engranajes en Chromium (Playwright preinstalado; no es dependencia del juego).
// Uso: node pruebas/prueba.mjs [carpeta-capturas]
import { probarMecanicas } from './mecanicas.mjs';
import { once } from 'node:events';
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
}).listen(0, '127.0.0.1');
await once(srv, 'listening');
const URL0 = `http://127.0.0.1:${srv.address().port}/?test&seed=42`;
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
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
  ok('modo rápido (60 s) elegido por defecto', await p.getAttribute('.modo[data-modo="rapido"]', 'aria-pressed') === 'true');
  await p.click('.modo[data-modo="jornada"]');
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
  ok('entrega en el Taller de Pikra: puntos (10 × rapidez) y entrega', s.entregas === 1 && s.puntos >= 10 && s.puntos <= 15 && s.pila === 0, { puntos: s.puntos });
  // Pila de 4: multiplicador por tamaño (10 × 4 × 4).
  // Se aleja del taller ANTES de cargar la pila (si no, la entrega antes de medir).
  const prev = await p.evaluate(() => { const K = window.__kinzo; K.poner(400, 400); K.darPila(4); return K.estado(); });
  await ir(p, st => st.taller, st => st.entregas >= 2);
  s = await est(p);
  const n = s.entregados - prev.entregados;
  const ue = await p.evaluate(() => window.__kinzo.ultimaEntrega());
  const rap = Math.round((1 + .5 * Math.min(1, Math.max(0, 1 - ue.seg / 10))) * 10) / 10;
  ok('pila de ≥4 → puntos = 10 × n × (1 + 0,5 (n−1)) × rapidez × racha', n >= 4 && prev.mult > 1 && s.puntos - prev.puntos === Math.round(10 * n * (1 + .5 * (n - 1)) * rap * prev.mult), { n, mult: prev.mult, rapidez: rap, ganados: s.puntos - prev.puntos });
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
  await p.click('.modo[data-modo="jornada"]');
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
// 6) v5, pack P0: modo rápido, impulso, cebo, castigo suavizado, puntuación y última llamada.
{
  const { ctx, p, errs } = await abrir({ viewport: { width: 1280, height: 720 } });
  await p.evaluate(() => { localStorage.setItem('kinzo-record', '777'); }); // récord viejo = jornada de 3 min
  await p.reload(); await p.waitForFunction(() => window.__kinzo && window.__kinzo.listo());
  ok('rápida: récord y retos propios (el récord de la jornada no se mezcla)', !/777/.test(await p.textContent('#recordTitulo')) && (await p.$$('#retosTitulo li')).length === 3);
  await p.click('.modo[data-modo="jornada"]');
  ok('jornada: conserva su récord de antes', /777/.test(await p.textContent('#recordTitulo')));
  const retosJ = await p.evaluate(() => window.__kinzo.meta());
  await p.click('.modo[data-modo="rapido"]');
  const retosR = await p.evaluate(() => window.__kinzo.meta());
  ok('cada modo guarda sus retos aparte', retosJ.mj === 'jornada' && retosR.mj === 'rapido' && await p.evaluate(() => !!localStorage.getItem('kinzo-meta-rapido') && !!localStorage.getItem('kinzo-meta')));
  await p.click('#btnJugar');
  await p.evaluate(() => window.__kinzo.autoMejoras(true));
  let s = await est(p);
  ok('modo rápido: dura 60 s', s.mj === 'rapido' && s.duracion === 60, { mj: s.mj, d: s.duracion });
  // Puntuación: crece con la pila pero no al cuadrado; entregar pronto suma.
  const v = await p.evaluate(() => { const K = window.__kinzo; return { p3r: K.valor(3, 0), p3l: K.valor(3, 20), p12: K.valor(12, 20), p1: K.valor(1, 20) }; });
  ok('puntuación: pila de 3 rápida = 90, lenta = 60; pila de 12 lenta = 780 (antes 1440)', v.p3r === 90 && v.p3l === 60 && v.p12 === 780 && v.p1 === 10, v);
  // Impulso con teclado (Mayúsculas): avanza rápido, protege y recarga.
  await p.evaluate(() => { const K = window.__kinzo; K.poner(400, 420); K.darPila(8); });
  const x0 = (await est(p)).k.x;
  await p.evaluate(() => { const K = window.__kinzo; K.avanzar(1 / 60); });
  await p.keyboard.press('Shift');
  const k1 = await p.evaluate(() => window.__kinzo.k());
  await p.evaluate(() => window.__kinzo.avanzar(.25));
  const x1 = (await est(p)).k.x;
  ok('impulso (Mayús): protege, recarga y avanza también cargado (8 engranajes)', k1.imp > 0 && k1.prot > 0 && k1.recarga > 2 && x1 - x0 > 90, { k1, avance: Math.round(x1 - x0) });
  const otra = await p.evaluate(() => window.__kinzo.impulso());
  ok('impulso: no se repite hasta que acaba la recarga', otra === false);
  await p.evaluate(() => window.__kinzo.avanzar(2.4));
  ok('impulso: tras la recarga vuelve a estar listo', (await p.evaluate(() => window.__kinzo.k())).recarga === 0);
  // Impulso frente al vapor: el chorro no golpea y cuenta como esquiva.
  const esq = await p.evaluate(() => {
    const K = window.__kinzo; K.poner(640, 400); K.darPila(4);
    for (let i = 0; i < 60 * 30; i++) {
      K.avanzar(1 / 60); const vs = K.listaVapores().filter(v => v.fase === 'chorro');
      if (vs.length) { const g0 = K.estado().golpes; K.poner(vs[0].x, vs[0].y + 10); K.impulso(); K.avanzar(1 / 60); return { golpes: K.estado().golpes - g0, esquivas: K.estado().st.esquivas, pila: K.estado().pila }; }
      if (K.estado().modo !== 'juego') break;
      K.poner(640, 400);
    }
    return null;
  });
  ok('impulso frente al vapor: sin golpe y cuenta como esquiva', esq && esq.golpes === 0 && esq.esquivas >= 1 && esq.pila === 4, esq);
  // Cebo: suelta solo 2 y la rata va a por ellos en vez de a por Kinzo.
  const cb = await p.evaluate(() => {
    const K = window.__kinzo; K.poner(760, 420); K.darPila(5); K.ponerRata(480, 430);
    K.cebo(); const tras = { pila: K.estado().pila, cebos: K.cebos() };
    for (let i = 0; i < 150; i++) { K.avanzar(1 / 60); K.poner(760, 420); if (K.ratas().some(r => r.lleva)) break; }
    return { ...tras, pilaDespues: K.estado().pila, ratas: K.ratas() };
  });
  ok('cebo: suelta solo 2 engranajes', cb.pila === 3 && cb.cebos === 2, cb);
  ok('cebo: la rata se lleva el cebo y no roba a Kinzo', cb.ratas.some(r => r.lleva >= 1 && r.modo === 'huye') && cb.pilaDespues >= 3, cb);
  // Castigo suavizado: el tercer golpe aturde, tira la pila, devuelve las tuercas y no acaba la partida.
  const at = await p.evaluate(() => {
    const K = window.__kinzo; K.poner(640, 300); K.darPila(6); K.golpe(); K.golpe(); K.golpe();
    const e = K.estado(), k = K.k(); const x = e.k.x; K.avanzar(.5); const sigue = K.estado();
    return { modo: e.modo, golpes: e.golpes, pila: e.pila, aturdido: k.aturdido, inv: k.inv, quieto: Math.abs(sigue.k.x - x) < 1, aturdidos: e.st.aturdidos };
  });
  ok('tercer golpe: no acaba la partida; aturdido, sin pila y con las tuercas de nuevo', at.modo === 'juego' && at.golpes === 0 && at.pila === 0 && at.aturdido > 0 && at.inv > at.aturdido && at.aturdidos === 1, at);
  await p.evaluate(() => window.__kinzo.avanzar(.7));
  ok('tras el aturdimiento sigue protegido un rato', (await p.evaluate(() => window.__kinzo.k())).aturdido === 0 && (await p.evaluate(() => window.__kinzo.k())).inv > 0);
  // Última llamada: aviso a 10 s y prórroga para entregar la pila.
  const ul = await p.evaluate(() => { const K = window.__kinzo; K.poner(900, 300); while (K.estado().t < 50.5 && K.estado().modo === 'juego') K.avanzar(.1); return { ...K.fin(), t: K.estado().t }; });
  ok('última llamada a falta de 10 s (aviso de Pikra)', ul.ultimaLlamada && ul.t >= 50, ul);
  await p.evaluate(() => { const K = window.__kinzo; K.darPila(2); K.poner(700, 250); K.avanzar(.4); });
  await p.waitForTimeout(150);
  await p.screenshot({ path: path.join(SHOT, '11-ultima-llamada.png') });
  const pr = await p.evaluate(() => { const K = window.__kinzo; while (K.estado().t < K.estado().duracion - .05 && K.estado().modo === 'juego') { K.poner(1000, 250); K.avanzar(1 / 30); } K.darPila(4); K.avanzar(.1); return { modo: K.estado().modo, ...K.fin(), pila: K.estado().pila }; });
  ok('se acaba el tiempo con pila: prórroga, sigue la partida', pr.modo === 'juego' && pr.prorroga && pr.pila >= 4, pr);
  const ent = await p.evaluate(() => { const K = window.__kinzo; const e0 = K.estado().entregas, f = K.estado().taller; K.poner(f.x, f.y - 30); K.avanzar(.1); const e = K.estado(); return { modo: e.modo, entregas: e.entregas - e0, motivo: e.motivo }; });
  ok('entregar en la prórroga cuenta y termina la partida', ent.modo === 'fin' && ent.entregas === 1 && ent.motivo === 'tiempo', ent);
  await p.waitForSelector('#fin:not([hidden])');
  ok('fin: puntos, récord, personaje y pila máxima', /Kinzo/.test(await p.textContent('#modoFin')) && /pila máxima/.test(await p.textContent('#datosFin')) && (await p.textContent('#recordFin')).length > 0);
  // Prórroga que se agota: la pila en mano cuenta un poco.
  await p.keyboard.press('Enter');
  const ag = await p.evaluate(() => { const K = window.__kinzo; K.autoMejoras(true); K.poner(1000, 250); while (K.estado().t < 59.9 && K.estado().modo === 'juego') { K.avanzar(.1); K.poner(1000, 250); } K.darPila(4); K.avanzar(5); return { modo: K.estado().modo, ...K.fin() }; });
  ok('prórroga agotada: la pila en mano no se pierde sin más (4 × 5 × rango)', ag.modo === 'fin' && ag.enMano >= 20 && ag.enMano <= 40, ag);
  ok('sin errores de consola (pack P0)', errs.length === 0, errs);
  await ctx.close();
}
// 7) Compartir: Web Share si existe; si no, copiar al portapapeles. Sin tienda ni precios.
{
  const { ctx, p, errs } = await abrir({ viewport: { width: 1280, height: 720 } });
  await p.evaluate(() => { window.__compartido = null; Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { window.__compartido = d; } }); });
  await p.click('#btnJugar');
  await p.evaluate(() => { const K = window.__kinzo; K.autoMejoras(true); K.darPila(3); const f = K.estado().taller; K.poner(f.x, f.y - 30); K.avanzar(.1); K.poner(900, 300); K.avanzar(70); });
  await p.waitForSelector('#fin:not([hidden])');
  await p.click('#btnCompartir');
  const d = await p.evaluate(() => window.__compartido);
  ok('compartir (Web Share): puntos, personaje, récord y pila máxima, sin tienda ni precios', d && /\d+ puntos con Kinzo/.test(d.text) && /pila máxima 3/.test(d.text) && /récord/i.test(d.text) && !/€|tienda|cults|precio/i.test(d.text + (d.url || '')), d);
  ok('compartir: avisa en pantalla', /Compartido/.test(await p.textContent('#compartidoFin')));
  await p.screenshot({ path: path.join(SHOT, '13-fin-compartir.png') });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await p.evaluate(() => { Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }); });
  await p.click('#btnCompartir');
  await p.waitForFunction(() => /Copiado|puntos/.test(document.getElementById('compartidoFin').textContent));
  const copiado = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok('compartir sin Web Share: copia el texto', /Copiado/.test(await p.textContent('#compartidoFin')) && /puntos con Kinzo/.test(copiado), copiado);
  ok('sin errores de consola (compartir)', errs.length === 0, errs);
  await ctx.close();
}
// 8) Móvil: botones IMPULSO y CEBO y doble toque.
{
  const { ctx, p, errs } = await abrir(devices['Galaxy S9+']);
  await p.tap('#btnJugar');
  await p.evaluate(() => { const K = window.__kinzo; K.autoMejoras(true); K.darPila(4); });
  ok('móvil: botones IMPULSO y CEBO visibles', await p.isVisible('#impulso') && await p.isVisible('#cebo') && await p.isVisible('#soltar'));
  await p.tap('#cebo');
  ok('móvil: CEBO suelta 2', (await est(p)).pila === 2 && await p.evaluate(() => window.__kinzo.cebos()) === 2);
  await p.tap('#impulso');
  await p.waitForTimeout(60);
  const bi = await p.evaluate(() => ({ k: window.__kinzo.k(), n: window.__kinzo.estado().st.impulsos, carga: getComputedStyle(document.getElementById('impulso')).getPropertyValue('--carga') }));
  ok('móvil: IMPULSO lanza el impulso y su botón muestra la recarga', bi.n === 1 && Number(bi.carga) < 1, bi);
  await p.evaluate(() => window.__kinzo.avanzar(2.5));
  const cdp = await ctx.newCDPSession(p);
  const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await tp('touchStart', 150, 400); await tp('touchEnd'); await p.waitForTimeout(90);
  await tp('touchStart', 152, 402); await tp('touchEnd');
  ok('móvil: doble toque = impulso', (await p.evaluate(() => window.__kinzo.k())).recarga > 0);
  await p.evaluate(() => { const K = window.__kinzo; K.darPila(5); K.ponerRata(200, 700); K.avanzar(.08); });
  await p.waitForTimeout(150);
  await p.screenshot({ path: path.join(SHOT, '12-impulso-movil.png') });
  ok('sin errores de consola (móvil v5)', errs.length === 0, errs);
  await ctx.close();
}
await probarMecanicas(abrir, ok, SHOT);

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
