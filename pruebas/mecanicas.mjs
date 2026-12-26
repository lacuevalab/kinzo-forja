// Escenas controladas para reproducir los casos límite. Se ejecutan desde prueba.mjs.
import path from 'node:path';

export async function probarMecanicas(abrir, ok, carpeta) {
  const { ctx, p, errs } = await abrir({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });
  try {
    await p.screenshot({ path: path.join(carpeta, '14-eleccion-estrecho.png') });
    const legibles = await p.evaluate(() => {
      const fichas = [...document.querySelectorAll('.pj')].map(b => b.getBoundingClientRect());
      const boton = document.querySelector('#btnJugar').getBoundingClientRect();
      return fichas.length === 3 && boton.bottom <= innerHeight && fichas.every(f =>
        f.left >= 0 && f.right <= innerWidth && f.bottom <= boton.top && f.top === fichas[0].top);
    });
    ok('320 × 568 permite elegir entre los tres personajes sin taparlos con JUGAR', legibles);
    await p.tap('#btnJugar');
    const casos = await p.evaluate(() => {
      const K = window.__kinzo, C = window.KINZO_CONFIG, paso = 1 / 60;
      const nueva = () => {
        for (const id of ['btnPausa', 'btnSalir', 'btnJugar']) document.getElementById(id).click();
      };
      const soltar = () => {
        for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { key: ' ' }));
      };
      const recoger = () => { const g = K.estado().engranajes[0]; K.poner(g.x, g.y + 8); K.avanzar(paso); };
      const entregar = () => { const t = K.estado().taller; K.poner(t.x, t.y); K.avanzar(paso); };
      const salida = {};
      // La rata cruza por encima de Kinzo, que permanece inmóvil.
      K.darPila(5); K.ponerRata(381, 630); K.avanzar(.15);
      salida.robo = { rescates: K.estado().st.rescatados, lleva: K.ratas()[0].lleva };
      K.avanzar(4);
      salida.fuga = K.ratas().length;
      nueva(); recoger(); recoger();
      const k = K.estado().k;
      K.ponerRata(k.x + 10, k.y - 6); K.avanzar(paso);
      const robadas = K.ratas()[0].lleva;
      recoger(); entregar(); K.avanzar(4);
      salida.inicio = { robadas, entregadas: K.estado().entregados, nuevas: K.estado().engranajes.length };
      nueva(); K.darPila(5); K.ponerRata(384, 630); K.cebo(); K.avanzar(paso);
      salida.cebo = { pila: K.estado().pila, modo: K.ratas()[0].modo, lleva: K.ratas()[0].lleva };
      // La misma esquiva atraviesa dos peligros, sin duplicar la devolución.
      nueva(); K.darPila(4); K.ponerRata(384, 630); K.ponerRata(395, 630);
      K.impulso(); K.avanzar(paso * 4);
      salida.esquiva = { n: K.estado().st.esquivas, pila: K.estado().pila, recarga: K.k().recarga,
        esperada: C.impulso.recarga - C.impulso.rebajaEsquiva - K.estado().t };
      nueva(); K.darPila(2); K.impulso(); K.avanzar(.22);
      const pos = K.estado().k; K.ponerRata(pos.x + 8, pos.y - 6); K.avanzar(paso);
      salida.cola = { n: K.estado().st.esquivas, pila: K.estado().pila, recarga: K.k().recarga };
      nueva(); K.darPila(3); K.avanzar(8); soltar(); K.avanzar(.7);
      // Recoger solo las piezas que se acaban de soltar.
      for (const g of K.estado().engranajes.slice(1)) { K.poner(g.x, g.y + 8); K.avanzar(paso); }
      entregar(); salida.rapidez = K.ultimaEntrega();
      nueva(); K.darPila(1); entregar(); K.poner(360, 636); K.darPila(2);
      const p2 = K.prevision(); K.darPila(3); const p3 = K.prevision();
      entregar(); salida.prevision = { p2, p3, real: K.ultimaEntrega() };
      nueva(); K.darPila(K.estado().pilaMax); salida.llena = K.prevision().siguiente;
      nueva(); K.poner(60, 220); K.avanzar(59.95); K.darPila(4); K.avanzar(.1);
      const antes = K.estado().pila; soltar(); const cebo = K.cebo();
      salida.prorroga = { activa: !!K.fin().prorroga, cebo, antes, despues: K.estado().pila };
      nueva(); K.darPila(4);
      return salida;
    });
    const { robo, fuga, inicio, cebo, esquiva, cola, rapidez, prevision, llena, prorroga } = casos;
    ok('el propio robo no cuenta como rescate', robo.rescates === 0 && robo.lleva === 2, robo);
    ok('la rata que escapa libera su plaza', fuga === 0, fuga);
    ok('el robo de las primeras piezas no bloquea la siguiente aparición', inicio.robadas === 2 && inicio.entregadas === 1 && inicio.nuevas > 0, inicio);
    ok('una rata distraída que te roza no cobra el cebo dos veces', cebo.pila === 3 && (cebo.modo === 'cebo' || cebo.lleva === 1), cebo);
    ok('dos peligros en un impulso solo devuelven una recarga parcial', esquiva.n === 2 && esquiva.pila === 4 && Math.abs(esquiva.recarga - esquiva.esperada) < .001, esquiva);
    ok('al acabar el desplazamiento aún hay protección, sin rebaja', cola.n === 1 && cola.pila === 2 && cola.recarga > 2, cola);
    ok('recoger la misma pila conserva el tiempo de viaje', rapidez?.n === 3 && rapidez.seg > 8 && rapidez.rp <= 1.1, rapidez);
    ok('previsión de una más y entrega real coinciden con la racha', prevision.p2.siguiente === prevision.p3.ahora && prevision.real.mr > 1 && prevision.p3.ahora === prevision.real.pts, prevision);
    ok('a máxima capacidad no se promete otra pieza', llena === null);
    ok('en prórroga ni Espacio ni CEBO pueden vaciar la pila', prorroga.activa && !prorroga.cebo && prorroga.antes > 0 && prorroga.antes === prorroga.despues, prorroga);
    await p.screenshot({ path: path.join(carpeta, '15-carga-estrecho.png') });
    const cdp = await ctx.newCDPSession(p);
    const tocar = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const dedo = { id: 1, x: 70, y: 380 };
    await tocar('touchStart', dedo); await tocar('touchStart', dedo, { id: 2, x: 200, y: 340 });
    await tocar('touchEnd');
    ok('apoyar un segundo dedo no suelta las cuatro piezas', await p.evaluate(() => window.__kinzo.estado().pila === 4));
    await p.waitForTimeout(330);
    await tocar('touchStart', dedo);
    await tocar('touchMove', { ...dedo, y: 315 });
    await p.evaluate(() => window.__kinzo.avanzar(.08));
    await tocar('touchEnd');
    await tocar('touchStart', dedo); await tocar('touchEnd');
    const previo = await p.evaluate(() => { const K = window.__kinzo; K.avanzar(.4); return K.estado(); });
    ok('recolocar el pulgar tras arrastrar no activa un impulso', previo.st.impulsos === 0);
    await p.tap('#impulso');
    const tras = await p.evaluate(() => { const K = window.__kinzo; K.avanzar(.22); return K.estado(); });
    ok('el impulso mantiene el rumbo vertical tras levantar el dedo', tras.k.y < previo.k.y - 70 && Math.abs(tras.k.x - previo.k.x) < 1, tras.k);
    await p.setViewportSize({ width: 780, height: 360 });
    await p.waitForFunction(() => document.getElementById('juego').width === 780);
    await p.screenshot({ path: path.join(carpeta, '16-giro.png') });
    const giro = await p.evaluate(() => window.__kinzo.estado());
    ok('girar conserva la carga, los puntos y la partida', giro.modo === 'juego' && giro.pila === tras.pila && giro.puntos === tras.puntos);
    await p.tap('#btnPausa'); await p.tap('#btnSalir'); await p.tap('#btnJugar');
    await p.evaluate(() => window.__kinzo.darPila(3));
    await p.screenshot({ path: path.join(carpeta, '17-horizontal.png') });
    ok('al volver a jugar se usa la plaza horizontal', !(await p.evaluate(() => window.__kinzo.estado().mundo.vertical)));
    ok('sin errores en las mecánicas nuevas', errs.length === 0, errs);
  } finally { await ctx.close(); }
}
