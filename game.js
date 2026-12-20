// Kinzo y la Forja — juego completo en canvas 2D. Sin librerías ni red: todo se dibuja en código
// salvo los dos recursos propios (engranaje y Piedra de la Forja) y el retrato del título.
(() => {
  'use strict';
  const C = window.KINZO_CONFIG;
  const Q = new URLSearchParams(location.search);
  const TEST = Q.has('test');
  let seed = (Number(Q.get('seed')) || Date.now()) % 2147483646 + 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const TAU = Math.PI * 2;

  // ---------- recursos ----------
  const cargar = src => { const i = new Image(); i.src = src; return i; };
  const IMG = { gear: cargar('assets/engranaje-cobre.png'), stone: cargar('assets/piedra-de-la-forja.png'), taller: cargar('assets/forja-taller.png') };
  const SPRITE = {}; for (const [id, P] of Object.entries(C.personajes)) if (P.sprite) SPRITE[id] = cargar(P.sprite);
  const listo = im => im && im.complete && im.naturalWidth > 0;
  let gearSprite = null; // engranaje reescalado una vez (rendimiento en móvil)
  function prepGear() {
    if (gearSprite || !IMG.gear.complete || !IMG.gear.naturalWidth) return;
    const c = document.createElement('canvas'); c.width = c.height = 96;
    c.getContext('2d').drawImage(IMG.gear, 0, 0, 96, 96); gearSprite = c;
  }

  // ---------- canvas y escala ----------
  const cv = document.getElementById('juego');
  const ctxJuego = cv.getContext('2d');
  let ctx = ctxJuego; // se cambia un instante para dibujar las miniaturas de personaje
  let VW = 0, VH = 0, dpr = 1, esc = 1, offX = 0, offY = 0, W = 1200, H = 720, L = null;
  let fondo = null, viñeta = null;

  function elegirMundo() {
    const vertical = innerHeight > innerWidth * 1.05;
    W = vertical ? 720 : 1200; H = vertical ? 1120 : 720;
    L = trazar(W, H, vertical);
  }
  function resize() {
    VW = innerWidth; VH = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
    esc = Math.min(VW / W, VH / H); offX = (VW - W * esc) / 2; offY = (VH - H * esc) / 2;
    fondo = pintarFondo(); viñeta = pintarViñeta();
  }

  // ---------- trazado de la plaza ----------
  function trazar(W, H, vertical) {
    const top = vertical ? 170 : 150;
    const area = { x0: 34, y0: top + 16, x1: W - 34, y1: H - 34 };
    const forja = vertical ? { x: W / 2, y: H - 118 } : { x: 118, y: H * 0.62 };
    const fr = (fx, fy) => ({ x: lerp(area.x0, area.x1, fx), y: lerp(area.y0, area.y1, fy) });
    const rejillas = (vertical
      ? [[.22, .1], [.78, .12], [.5, .3], [.18, .45], [.82, .5], [.42, .62], [.72, .74], [.24, .78]]
      : [[.34, .14], [.62, .1], [.88, .2], [.5, .45], [.78, .55], [.3, .7], [.6, .82], [.9, .84]]).map(([a, b]) => fr(a, b));
    const farolas = vertical
      ? [{ x: 40, y: top + 84 }, { x: W - 40, y: top + 84 }, { x: 40, y: H - 60 }, { x: W - 40, y: H - 60 }, { x: 40, y: H * .55 }, { x: W - 40, y: H * .55 }]
      : [{ x: 44, y: top + 78 }, { x: W - 44, y: top + 78 }, { x: 44, y: H - 50 }, { x: W - 44, y: H - 50 }, { x: W * .45, y: H - 26 }];
    return { vertical, top, area, forja, rejillas, farolas };
  }

  // ---------- dibujo del fondo (una vez por tamaño) ----------
  function lienzo(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function pintarFondo() {
    const k = esc * dpr, c = lienzo(W * k, H * k), g = c.getContext('2d');
    g.scale(k, k);
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    // Adoquines.
    g.fillStyle = '#24170e'; g.fillRect(0, 0, W, H);
    const fila = 26;
    for (let y = L.top - 10, i = 0; y < H + fila; y += fila * .78, i++) {
      for (let x = (i % 2) * -18; x < W + 40; x += 36 + r() * 8) {
        const w = 30 + r() * 8, h = fila * .66, tono = 30 + r() * 18;
        g.fillStyle = `rgb(${tono + 18},${tono + 6},${tono - 6})`;
        redondo(g, x, y, w, h, 7); g.fill();
        g.fillStyle = 'rgba(255,190,120,.05)'; redondo(g, x + 2, y + 1, w - 4, h * .4, 5); g.fill();
      }
    }
    // Luz cálida del suelo bajo las farolas y la forja (horneada).
    for (const f of L.farolas) halo(g, f.x, f.y + 10, 170, 'rgba(255,150,60,.16)');
    halo(g, L.forja.x, L.forja.y, 260, 'rgba(255,110,30,.14)');
    // Tuberías de cobre con verdín que llevan el vapor a las rejillas.
    g.lineCap = 'round';
    for (const p of L.rejillas) {
      const edge = L.vertical ? { x: p.x < W / 2 ? 0 : W, y: p.y } : { x: p.x, y: H };
      g.strokeStyle = '#5a3a22'; g.lineWidth = 9; g.beginPath(); g.moveTo(edge.x, edge.y); g.lineTo(p.x, p.y); g.stroke();
      g.strokeStyle = '#b86b3a'; g.lineWidth = 5; g.beginPath(); g.moveTo(edge.x, edge.y); g.lineTo(p.x, p.y); g.stroke();
      g.strokeStyle = 'rgba(63,181,163,.55)'; g.lineWidth = 2; g.setLineDash([6, 14]); g.beginPath(); g.moveTo(edge.x, edge.y); g.lineTo(p.x, p.y); g.stroke(); g.setLineDash([]);
    }
    for (const p of L.rejillas) rejilla(g, p.x, p.y);
    // Fachadas del borde superior: madera, ventanas encendidas, estandartes con engranaje.
    casas(g, r);
    // Bordes laterales e inferior: murete de piedra, barriles y cajas.
    g.fillStyle = '#1a110a'; g.fillRect(0, H - 14, W, 14); g.fillRect(0, L.top, 12, H); g.fillRect(W - 12, L.top, 12, H);
    for (let i = 0; i < 5; i++) barril(g, 16 + r() * 40, L.top + 60 + r() * (H - L.top - 140));
    for (let i = 0; i < 4; i++) barril(g, W - 30 - r() * 30, L.top + 80 + r() * (H - L.top - 160));
    for (const f of L.farolas) farola(g, f.x, f.y);
    return c;
  }
  function pintarViñeta() {
    const c = lienzo(VW * dpr, VH * dpr), g = c.getContext('2d');
    const gr = g.createRadialGradient(c.width / 2, c.height * .55, Math.min(c.width, c.height) * .3, c.width / 2, c.height * .55, Math.max(c.width, c.height) * .75);
    gr.addColorStop(0, 'rgba(10,5,2,0)'); gr.addColorStop(1, 'rgba(8,4,2,.72)');
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function redondo(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function halo(g, x, y, r, col) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  function engranajeForma(g, x, y, r, dientes, col, agujero) {
    g.beginPath();
    for (let i = 0; i < dientes * 2; i++) {
      const a0 = (i / (dientes * 2)) * TAU, a1 = ((i + 1) / (dientes * 2)) * TAU, rr = i % 2 ? r * .78 : r;
      g.lineTo(x + Math.cos(a0) * rr, y + Math.sin(a0) * rr); g.lineTo(x + Math.cos(a1) * rr, y + Math.sin(a1) * rr);
    }
    g.closePath(); g.fillStyle = col; g.fill();
    if (agujero) { g.beginPath(); g.arc(x, y, r * .32, 0, TAU); g.fillStyle = agujero; g.fill(); }
  }
  function rejilla(g, x, y) {
    const r = 30;
    g.save(); g.translate(x, y); g.scale(1, .62);
    g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + TAU / 16; g.lineTo(Math.cos(a) * (r + 6), Math.sin(a) * (r + 6)); } g.closePath();
    g.fillStyle = '#8a5530'; g.fill(); g.strokeStyle = 'rgba(63,181,163,.6)'; g.lineWidth = 2; g.stroke();
    g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + TAU / 16; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath();
    g.fillStyle = '#14100c'; g.fill();
    g.strokeStyle = '#3a2c22'; g.lineWidth = 4;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 10, -r * .9); g.lineTo(i * 10, r * .9); g.stroke(); }
    g.restore();
  }
  function casas(g, r) {
    const base = L.top, n = Math.ceil(W / 170);
    g.fillStyle = '#120b07'; g.fillRect(0, 0, W, base);
    const anchoCasa = W / n;
    for (let i = 0; i < n; i++) {
      const x = i * anchoCasa, w = anchoCasa - 6, h = base - 26 - r() * 18, y = base - h;
      g.fillStyle = '#3a2416'; g.fillRect(x + 3, y, w, h);
      g.fillStyle = '#4b2f1b'; g.fillRect(x + 8, y + 10, w - 10, h - 14);
      g.strokeStyle = '#21130a'; g.lineWidth = 5;
      g.strokeRect(x + 6, y + 6, w - 6, h - 6); g.beginPath(); g.moveTo(x + 6, y + h * .5); g.lineTo(x + w, y + h * .5); g.stroke();
      g.beginPath(); g.moveTo(x + 6, y + 6); g.lineTo(x + w * .5, y + h * .5); g.lineTo(x + w, y + 6); g.stroke();
      // Tejado.
      g.fillStyle = '#1b1512'; g.beginPath(); g.moveTo(x - 4, y + 8); g.lineTo(x + w * .5 + 3, y - 30 - r() * 10); g.lineTo(x + w + 10, y + 8); g.closePath(); g.fill();
      // Ventanas encendidas.
      for (let j = 0; j < 2; j++) {
        const wx = x + 18 + j * (w - 54), wy = y + h * .58;
        halo(g, wx + 12, wy + 12, 40, 'rgba(255,150,50,.25)');
        g.fillStyle = '#ffb34d'; g.fillRect(wx, wy, 24, 22); g.fillStyle = '#2a170b'; g.fillRect(wx + 11, wy, 2, 22); g.fillRect(wx, wy + 10, 24, 2);
      }
      // Estandarte con engranaje (emblema de Ferrum).
      if (i % 2 === 0) {
        const bx = x + w * .5 - 13, by = y + 12;
        g.fillStyle = '#e8d6b4'; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + 26, by); g.lineTo(bx + 26, by + 40); g.lineTo(bx + 13, by + 32); g.lineTo(bx, by + 40); g.closePath(); g.fill();
        engranajeForma(g, bx + 13, by + 16, 9, 8, '#d45a1c', '#e8d6b4');
      }
    }
    // Rótulos de decorado: la taberna de Borga y el taller de Pikra.
    rotulo(g, anchoCasa * .5, base - 8, 'Taberna de Borga', 'jarra');
    rotulo(g, W - anchoCasa * .5, base - 8, 'Taller de Pikra', 'engranaje');
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, base, W, 10);
  }
  function rotulo(g, x, y, texto, icono) {
    g.save(); g.font = '700 13px "Trebuchet MS", sans-serif'; const tw = g.measureText(texto).width + 34;
    g.fillStyle = '#2b190d'; redondo(g, x - tw / 2, y - 22, tw, 22, 5); g.fill(); g.strokeStyle = '#c8713c'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#f2d9b0'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(texto, x - tw / 2 + 26, y - 11);
    if (icono === 'engranaje') engranajeForma(g, x - tw / 2 + 14, y - 11, 7, 8, '#3fb5a3', '#2b190d');
    else { g.fillStyle = '#e0a347'; g.fillRect(x - tw / 2 + 9, y - 17, 9, 12); g.strokeStyle = '#e0a347'; g.lineWidth = 2; g.beginPath(); g.arc(x - tw / 2 + 19, y - 11, 3.5, -1.2, 1.2); g.stroke(); }
    g.restore();
  }
  function barril(g, x, y) {
    g.fillStyle = '#4a2c17'; redondo(g, x - 11, y - 14, 22, 28, 7); g.fill();
    g.fillStyle = '#2a1a10'; g.fillRect(x - 11, y - 6, 22, 3); g.fillRect(x - 11, y + 5, 22, 3);
    g.fillStyle = 'rgba(63,181,163,.45)'; g.fillRect(x - 11, y - 6, 4, 3);
  }
  function farola(g, x, y) {
    g.fillStyle = '#1a120c'; g.fillRect(x - 3, y - 40, 6, 46); g.fillRect(x - 8, y + 4, 16, 5);
    g.fillStyle = '#2b1d12'; g.fillRect(x - 9, y - 58, 18, 20); g.fillStyle = '#ffc45e'; g.fillRect(x - 6, y - 55, 12, 14);
    g.fillStyle = '#1a120c'; g.beginPath(); g.moveTo(x - 11, y - 58); g.lineTo(x, y - 66); g.lineTo(x + 11, y - 58); g.closePath(); g.fill();
  }

  // ---------- estado ----------
  const S = { modo: 'titulo', t: 0, puntos: 0, calor: 0, pila: 0, golpes: 0, entregados: 0, entregas: 0, motivo: '',
    k: { x: 0, y: 0, dir: 1, paso: 0, inv: 0, incl: 0, vx: 0, vy: 0 },
    engranajes: [], vapores: [], chispas: [], parts: [], textos: [], tutorial: 0, sigEngr: 0, sigVapor: 0, sigChispa: 0, vaporOn: false, temblor: 0, destello: 0 };
  const tercio = () => (S.t < C.partida.duracion / 3 ? 0 : S.t < C.partida.duracion * 2 / 3 ? 1 : 2);
  const radioK = () => C.kinzo.radio - (C.personajes[S.pj]?.radioMenos || 0) + C.kinzo.radioPorEngranaje * S.pila;
  const velK = () => C.kinzo.velocidad * (C.personajes[S.pj]?.velocidad || 1) * Math.max(C.kinzo.velocidadMinima, 1 - C.kinzo.frenoPorEngranaje * Math.pow(.72, S.m.botas) * S.pila);
  const vibrar = p => { try { navigator.vibrate?.(p); } catch { /* sin vibración */ } };

  // ---------- mejoras de la partida (1 de 3, estilo Vampire Survivors) ----------
  const MEJORAS = {
    iman:     { nombre: 'Imán de cobre',      max: 3, desc: n => `Recoges engranajes desde más lejos (nivel ${n})` },
    botas:    { nombre: 'Sandalias ligeras',  max: 3, desc: () => 'La pila te frena menos' },
    sombrero: { nombre: 'Sombrero ancho',     max: 2, desc: () => 'Caben 3 engranajes más en la pila' },
    fuelle:   { nombre: 'Fuelle',             max: 3, desc: () => 'La forja se enfría más despacio' },
    brasas:   { nombre: 'Brasas vivas',       max: 2, desc: () => 'Cada entrega calienta más la forja' },
    tuerca:   { nombre: 'Tuerca de repuesto', max: 2, desc: () => 'Aguantas un golpe más sin entregar' },
    oido:     { nombre: 'Oído fino',          max: 2, desc: () => 'El vapor avisa antes de salir' }
  };
  const modsVacios = () => Object.fromEntries(Object.keys(MEJORAS).map(k => [k, 0]));
  S.m = modsVacios();
  S.pj = 'kinzo'; S.ratas = [];
  const pilaMax = () => C.kinzo.pilaMaxima - (C.personajes[S.pj]?.pilaMenos || 0) + 3 * S.m.sombrero;
  const golpesMax = () => C.golpes.maximosSinEntregar + S.m.tuerca;
  const multRacha = () => C.racha.pasos[Math.min(S.racha, C.racha.pasos.length - 1)];
  const multTotal = () => multRacha() * S.multRango;

  // ---------- retos y rango (estilo Subway Surfers) ----------
  const RETOS = {
    pila:    { niveles: [4, 5, 6, 7, 8, 9, 10, 12], txt: n => `Entrega una pila de ${n}`, stat: 'pilaMax' },
    pelos:   { niveles: [2, 3, 4, 5, 6, 8, 10],     txt: n => `Esquiva ${n} vapores por los pelos`, stat: 'pelos' },
    racha:   { niveles: [3, 4, 5, 6, 8, 10],        txt: n => `Haz ${n} entregas seguidas sin golpe`, stat: 'rachaMax' },
    aguanta: { niveles: [60, 90, 120, 150, 180],    txt: n => `Aguanta ${n} segundos`, stat: 't' },
    puntos:  { niveles: [300, 800, 1500, 2500, 4000, 6000, 9000], txt: n => `Consigue ${n} puntos`, stat: 'puntos' },
    mejoras: { niveles: [2, 3, 4, 5, 6, 7],         txt: n => `Elige ${n} mejoras en una partida`, stat: 'mejoras' },
    ratas:   { niveles: [2, 4, 6, 8, 10],           txt: n => `Recupera ${n} engranajes de las ratas`, stat: 'rescatados' }
  };
  function leerMeta() {
    let m = null; try { m = JSON.parse(almacen.get('kinzo-meta') || 'null'); } catch { /* corrupto */ }
    if (!m || !Array.isArray(m.retos)) m = { rango: 0, retos: [] };
    m.rango = numero(m.rango);
    m.retos = m.retos.filter(r => r && RETOS[r.tipo] && numero(r.n) > 0).map(r => ({ tipo: r.tipo, n: numero(r.n) })).slice(0, 3);
    while (m.retos.length < 3) m.retos.push(nuevoReto(m));
    return m;
  }
  function nuevoReto(m) {
    const usados = new Set(m.retos.map(r => r.tipo)), libres = Object.keys(RETOS).filter(t => !usados.has(t));
    const tipo = libres[Math.floor(Math.random() * libres.length)], niv = RETOS[tipo].niveles;
    const i = clamp(Math.floor(m.rango * .6) + Math.floor(Math.random() * 2), 0, niv.length - 1);
    return { tipo, n: niv[i] };
  }
  const numero = v => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; }; // lectura saneada (sin NaN)
  const guardarMeta = m => almacen.set('kinzo-meta', JSON.stringify(m));
  const textoReto = r => RETOS[r.tipo].txt(r.n);
  let META = null; // se lee tras definir el almacén

  function nuevaPartida() {
    elegirMundo(); resize();
    Object.assign(S, { modo: 'juego', t: 0, puntos: 0, calor: C.forja.calorInicial, pila: 0, golpes: 0, entregados: 0, entregas: 0, motivo: '',
      engranajes: [], vapores: [], chispas: [], parts: [], textos: [], tutorial: 3, sigEngr: 0, sigVapor: 0, sigChispa: C.chispas.empiezan, vaporOn: false, temblor: 0, destello: 0,
      m: { ...modsVacios(), ...(C.personajes[S.pj]?.mejoras || {}) }, ratas: [], sigRata: C.ratas.empiezan, racha: 0, nivel: 0, pendiente: false, banner: null,
      record: numero(almacen.get('kinzo-record')), batido: false,
      multRango: 1 + Math.min(META.rango, C.rango.maximo) * C.rango.bonoPorNivel,
      st: { pilaMax: 0, pelos: 0, rachaMax: 0, t: 0, puntos: 0, mejoras: 0, rescatados: 0 } });
    META.retos.forEach(r => { r.hecho = false; });
    Object.assign(S.k, { x: W / 2, y: lerp(L.area.y0, L.area.y1, .5), dir: 1, paso: 0, inv: 0, incl: 0, vx: 0, vy: 0 });
    // Primer engranaje a la vista, hacia el lado contrario de la forja.
    ponerEngranaje(L.vertical ? { x: W / 2 + 120, y: S.k.y - 90 } : { x: S.k.x + 170, y: S.k.y - 40 });
  }
  function ponerEngranaje(p, v) {
    S.engranajes.push({ x: clamp(p.x, L.area.x0 + 20, L.area.x1 - 20), y: clamp(p.y, L.area.y0 + 20, L.area.y1 - 20),
      vx: v?.x || 0, vy: v?.y || 0, rot: rnd() * TAU, giro: (rnd() - .5) * 1.4, quieto: v ? .45 : 0, nace: 0 });
  }
  function sitioLibre(lejos) {
    for (let n = 0; n < 40; n++) {
      const p = { x: lerp(L.area.x0 + 40, L.area.x1 - 40, rnd()), y: lerp(L.area.y0 + 30, L.area.y1 - 30, rnd()) };
      if (dist(p, L.forja) < 150) continue;
      if (dist(p, S.k) < (lejos || C.engranajes.distanciaMinimaAKinzo)) continue;
      if (S.vapores.some(v => dist(p, v.p) < C.vapor.radio + 20)) continue;
      return p;
    }
    return { x: W / 2, y: lerp(L.area.y0, L.area.y1, .3) };
  }

  // ---------- entrada ----------
  const teclas = new Set();
  const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0 };
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'w', 'a', 's', 'd'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    teclas.add(k);
    if (k === ' ' && S.modo === 'juego') soltar();
    if ((k === 'p' || k === 'escape') && (S.modo === 'juego' || S.modo === 'pausa')) alternarPausa();
    if (k === 'enter' && S.modo === 'titulo') empezar();
    if (S.modo === 'mejora' && ['1', '2', '3'].includes(k)) elegirMejora(Number(k) - 1);
    // «Una más»: en la pantalla de fin, Enter o Espacio reinician al instante.
    if ((k === 'enter' || k === ' ') && S.modo === 'fin' && !$('#fin').hidden) empezar();
  });
  addEventListener('keyup', e => teclas.delete(e.key.toLowerCase()));
  addEventListener('blur', () => teclas.clear());
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') document.body.classList.add('tactil');
    if (S.modo !== 'juego') return;
    if (joy.id === null) { joy.id = e.pointerId; joy.ox = joy.x = e.clientX; joy.oy = joy.y = e.clientY; joy.dx = joy.dy = 0; cv.setPointerCapture?.(e.pointerId); }
    else soltar(); // segundo dedo: soltar de golpe
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerId !== joy.id) return;
    joy.x = e.clientX; joy.y = e.clientY;
    const dx = joy.x - joy.ox, dy = joy.y - joy.oy, m = Math.hypot(dx, dy), R = 56;
    if (m > R) { joy.ox = joy.x - dx / m * R; joy.oy = joy.y - dy / m * R; } // la base sigue al dedo (joystick flotante)
    const mm = Math.min(m, R);
    joy.dx = m ? dx / m * mm / R : 0; joy.dy = m ? dy / m * mm / R : 0;
  });
  const finJoy = e => { if (e.pointerId === joy.id) { joy.id = null; joy.dx = joy.dy = 0; } };
  cv.addEventListener('pointerup', finJoy); cv.addEventListener('pointercancel', finJoy);
  addEventListener('touchstart', () => document.body.classList.add('tactil'), { passive: true, once: true });
  try { if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('tactil'); } catch { /* sin matchMedia */ }
  function direccion() {
    let x = 0, y = 0;
    if (teclas.has('arrowleft') || teclas.has('a')) x -= 1;
    if (teclas.has('arrowright') || teclas.has('d')) x += 1;
    if (teclas.has('arrowup') || teclas.has('w')) y -= 1;
    if (teclas.has('arrowdown') || teclas.has('s')) y += 1;
    if (x || y) { const m = Math.hypot(x, y); return { x: x / m, y: y / m }; }
    if (joy.id !== null) { const m = Math.hypot(joy.dx, joy.dy); return m < .18 ? { x: 0, y: 0 } : { x: joy.dx, y: joy.dy }; }
    return { x: 0, y: 0 };
  }

  // ---------- sonido (Web Audio, sintetizado) ----------
  const almacen = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } } };
  let AC = null, master = null, silencio = almacen.get('kinzo-silencio') === '1';
  function audio() {
    if (AC || !(window.AudioContext || window.webkitAudioContext)) return;
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = silencio ? 0 : C.sonido.volumen; master.connect(AC.destination);
  }
  function tono(f, dur, tipo = 'sine', vol = .3, f2 = null, ret = 0) {
    if (!AC || silencio) return;
    const t = AC.currentTime + ret, o = AC.createOscillator(), g = AC.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02);
  }
  let ruidoBuf = null;
  function ruido(dur, filtro, frec, vol, subir = false) {
    if (!AC || silencio) return;
    if (!ruidoBuf) { ruidoBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t = AC.currentTime, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    s.buffer = ruidoBuf; s.loop = true; f.type = filtro; f.frequency.value = frec;
    g.gain.setValueAtTime(subir ? .001 : vol, t); if (subir) g.gain.exponentialRampToValueAtTime(vol, t + dur * .9); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + .05);
  }
  const SFX = {
    coger: () => { tono(1320, .09, 'triangle', .22); tono(1760, .12, 'triangle', .16, null, .05); },
    entregar: n => { ruido(.35, 'bandpass', 900, .2); [523, 659, 784, 1046].slice(0, Math.min(4, 1 + Math.floor(n / 2))).forEach((f, i) => tono(f, .3, 'triangle', .2, null, i * .07)); },
    silbido: d => ruido(d, 'highpass', 5200, .09, true),
    vapor: () => ruido(.9, 'lowpass', 1400, .32),
    golpe: () => { tono(140, .25, 'square', .22, 60); ruido(.2, 'lowpass', 600, .2); },
    chispa: () => ruido(.25, 'bandpass', 3000, .14),
    soltar: () => { for (let i = 0; i < 4; i++) tono(900 + rnd() * 500, .06, 'triangle', .12, null, i * .05); },
    fin: ok => (ok ? [523, 659, 784, 1046] : [392, 330, 262, 196]).forEach((f, i) => tono(f, .35, 'triangle', .22, null, i * .14)),
    pelos: () => { tono(880, .08, 'sine', .18, 1400); tono(1400, .1, 'sine', .12, null, .06); },
    nivel: () => [659, 784, 988, 1318].forEach((f, i) => tono(f, .22, 'triangle', .2, null, i * .06)),
    record: () => [784, 988, 1175, 1568, 1976].forEach((f, i) => tono(f, .28, 'square', .1, null, i * .08)),
    reto: () => { tono(1046, .15, 'triangle', .18); tono(1568, .3, 'triangle', .16, null, .1); },
    rata: () => { for (let i = 0; i < 3; i++) tono(2200 - i * 300, .05, 'square', .08, 1600, i * .06); }
  };
  META = leerMeta(); guardarMeta(META);

  // ---------- reglas ----------
  function golpe(origen) {
    if (S.k.inv > 0) return;
    S.k.inv = C.kinzo.invulnerable; S.golpes++; S.temblor = .35; SFX.golpe(); vibrar(70);
    if (S.racha >= 2) texto(S.k.x, S.k.y - 110, 'Racha perdida', '#c9a98a');
    S.racha = 0;
    const n = Math.ceil(S.pila / 2);
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(S.k.y - origen.y, S.k.x - origen.x) + (rnd() - .5) * 2.4, v = 160 + rnd() * 160;
      ponerEngranaje({ x: S.k.x, y: S.k.y - 30 }, { x: Math.cos(a) * v, y: Math.sin(a) * v });
    }
    S.pila -= n;
    if (n) texto(S.k.x, S.k.y - 80, `−${n}`, '#ff8f7a');
    if (S.golpes >= golpesMax()) terminar('golpes');
  }
  function soltar() {
    if (S.modo !== 'juego' || !S.pila) return;
    for (let i = 0; i < S.pila; i++) { const a = rnd() * TAU, v = 90 + rnd() * 90; ponerEngranaje({ x: S.k.x, y: S.k.y - 20 }, { x: Math.cos(a) * v, y: Math.sin(a) * v }); }
    S.pila = 0; SFX.soltar();
  }
  function entregar() {
    const n = S.pila, mr = multRacha(), pts = Math.round(C.puntos.porEngranaje * n * n * mr * S.multRango);
    S.puntos += pts; S.entregados += n; S.entregas++; S.golpes = 0; S.pila = 0;
    S.racha++; S.st.rachaMax = Math.max(S.st.rachaMax, S.racha); S.st.pilaMax = Math.max(S.st.pilaMax, n);
    S.calor = Math.min(C.forja.calorMaximo, S.calor + (n * C.forja.calorPorEngranaje + n * n * C.forja.calorBonoPorPila * .5) * (1 + .3 * S.m.brasas));
    S.destello = 1; SFX.entregar(n); vibrar(n >= 5 ? [20, 40, 30] : 18);
    const extra = [n > 1 ? `×${n}` : '', mr > 1 ? `racha ×${mr}` : ''].filter(Boolean).join(' · ');
    texto(L.forja.x, L.forja.y - 90, `+${pts}`, '#ffd08a', extra);
    if (!S.batido && S.record > 0 && S.puntos > S.record) { S.batido = true; S.banner = { s: '¡NUEVO RÉCORD!', t: 0 }; SFX.record(); vibrar([40, 60, 40, 60, 80]); }
    if (S.nivel < C.mejoras.umbrales.length && S.puntos >= C.mejoras.umbrales[S.nivel]) S.pendiente = true;
    for (let i = 0; i < 14 + n * 4; i++) { const a = rnd() * TAU, v = 80 + rnd() * 220; S.parts.push({ x: L.forja.x, y: L.forja.y - 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, vida: .6 + rnd() * .5, t: 0, tipo: 'brasa' }); }
  }
  function texto(x, y, s, col, extra = '') {
    // Si hay otro texto reciente cerca, este sube para no solaparse.
    for (const o of S.textos) if (o.t < .5 && Math.abs(o.x - x) < 120 && Math.abs(o.y - y) < 40) y = o.y - 46;
    S.textos.push({ x, y, s, col, extra, t: 0 });
  }

  // Mejoras: se ofrecen 3 al azar entre las que no están al máximo.
  let ofertas = [], autoElegir = false;
  function abrirMejoras() {
    S.pendiente = false; S.nivel++;
    const libres = Object.keys(MEJORAS).filter(k => S.m[k] < MEJORAS[k].max);
    if (!libres.length) return;
    ofertas = [];
    while (ofertas.length < 3 && libres.length) ofertas.push(libres.splice(Math.floor(rnd() * libres.length), 1)[0]);
    if (autoElegir) return elegirMejora(0);
    S.modo = 'mejora'; joy.id = null; joy.dx = joy.dy = 0; teclas.clear(); SFX.nivel(); vibrar(30);
    const cont = $('#cartas'); cont.textContent = '';
    ofertas.forEach((k, i) => {
      const M = MEJORAS[k], b = document.createElement('button'); b.type = 'button'; b.className = 'carta';
      const tit = document.createElement('strong'); tit.textContent = M.nombre;
      const d = document.createElement('span'); d.textContent = M.desc(S.m[k] + 1);
      const niv = document.createElement('em'); niv.textContent = `${'●'.repeat(S.m[k] + 1)}${'○'.repeat(M.max - S.m[k] - 1)}`;
      const tecla = document.createElement('kbd'); tecla.textContent = i + 1;
      b.append(tecla, tit, d, niv); b.addEventListener('click', () => elegirMejora(i)); cont.append(b);
    });
    $('#nivelTxt').textContent = `Nivel de forja ${S.nivel}`;
    mostrar('mejora');
  }
  function elegirMejora(i) {
    const k = ofertas[i]; if (!k) return;
    S.m[k]++; S.st.mejoras++; ofertas = [];
    S.k.inv = Math.max(S.k.inv, C.mejoras.invulnerableAlVolver);
    texto(S.k.x, S.k.y - 100, MEJORAS[k].nombre, '#3fe0c8');
    if (S.modo === 'mejora') { S.modo = 'juego'; mostrar(null); ultimo = performance.now(); }
  }
  // Retos: se comprueban durante la partida y se cobran al terminar.
  function comprobarRetos() {
    S.st.t = S.t; S.st.puntos = S.puntos;
    for (const r of META.retos) {
      if (r.hecho || S.st[RETOS[r.tipo].stat] < r.n) continue;
      r.hecho = true; SFX.reto(); vibrar([25, 40, 25]);
      S.banner = { s: '¡Reto cumplido!', sub: textoReto(r), t: 0 };
    }
  }
  function pintarRetos(ul, conHechos) {
    ul.textContent = '';
    for (const r of META.retos) {
      const li = document.createElement('li'); li.textContent = textoReto(r);
      if (conHechos && r.hecho) li.className = 'hecho';
      ul.append(li);
    }
  }
  const textoRango = () => { const r = Math.min(META.rango, C.rango.maximo); return `Rango de forjador ${META.rango} · puntos ×${(1 + r * C.rango.bonoPorNivel).toFixed(1)}`; };
  function terminar(motivo) {
    if (S.modo !== 'juego') return;
    S.modo = 'fin'; S.motivo = motivo; joy.id = null;
    comprobarRetos();
    const prev = S.record, nuevo = S.puntos > prev;
    if (nuevo) almacen.set('kinzo-record', String(S.puntos));
    SFX.fin(motivo === 'tiempo'); vibrar(motivo === 'tiempo' ? [30, 50, 30] : 120);
    const tit = { tiempo: '¡La forja aguantó!', frio: 'La forja se enfrió', golpes: 'Demasiado vapor' }[motivo];
    $('#t3').textContent = tit;
    $('#motivo').textContent = { tiempo: 'Tres minutos con la forja encendida.', frio: 'Lleva engranajes antes de que se apague.', golpes: `${golpesMax()} golpes seguidos sin entregar.` }[motivo];
    $('#puntosFin').textContent = S.puntos;
    // «Te faltaron X»: la distancia al récord es lo que pide otra partida.
    $('#recordFin').textContent = nuevo ? (prev ? `¡Nuevo récord! (antes ${prev})` : '¡Primer récord!') : `Te faltaron ${prev - S.puntos} para tu récord (${prev})`;
    // Cobrar retos cumplidos: suben el rango y se cambian por otros nuevos.
    const hechos = META.retos.filter(r => r.hecho);
    pintarRetos($('#retosFin'), true);
    if (hechos.length) {
      META.rango += hechos.length;
      META.retos = META.retos.filter(r => !r.hecho).map(({ tipo, n }) => ({ tipo, n }));
      while (META.retos.length < 3) META.retos.push(nuevoReto(META));
      guardarMeta(META);
      $('#rangoFin').textContent = `¡Sube de rango! ${textoRango()}`;
    } else $('#rangoFin').textContent = textoRango();
    setTimeout(() => { if (S.modo === 'fin') mostrar('fin'); }, C.fin.espera * 1000);
  }

  // ---------- simulación ----------
  function paso(dt) {
    S.t += dt;
    const k = S.k, tr = tercio();
    // Movimiento: más pila = más lento.
    const d = direccion(), v = velK();
    k.vx = lerp(k.vx, d.x * v, Math.min(1, dt * 14)); k.vy = lerp(k.vy, d.y * v, Math.min(1, dt * 14));
    const r = radioK();
    k.x = clamp(k.x + k.vx * dt, L.area.x0 + r * .6, L.area.x1 - r * .6);
    k.y = clamp(k.y + k.vy * dt, L.area.y0 + 10, L.area.y1 - 4);
    const vel = Math.hypot(k.vx, k.vy);
    if (vel > 20) { k.paso += dt * (6 + vel / 40); if (Math.abs(k.vx) > 15) k.dir = Math.sign(k.vx); }
    k.incl = lerp(k.incl, -k.vx / C.kinzo.velocidad, Math.min(1, dt * 5));
    k.inv = Math.max(0, k.inv - dt);
    // Engranajes en el suelo.
    for (const g of S.engranajes) {
      g.nace = Math.min(1, g.nace + dt * 3); g.rot += g.giro * dt;
      if (g.vx || g.vy) {
        g.x += g.vx * dt; g.y += g.vy * dt; g.vx *= Math.pow(.04, dt); g.vy *= Math.pow(.04, dt); g.rot += dt * 8;
        if (g.x < L.area.x0 + 14 || g.x > L.area.x1 - 14) { g.vx *= -.6; g.x = clamp(g.x, L.area.x0 + 14, L.area.x1 - 14); }
        if (g.y < L.area.y0 + 14 || g.y > L.area.y1 - 14) { g.vy *= -.6; g.y = clamp(g.y, L.area.y0 + 14, L.area.y1 - 14); }
        if (Math.hypot(g.vx, g.vy) < 8) g.vx = g.vy = 0;
      }
      g.quieto = Math.max(0, g.quieto - dt);
    }
    for (let i = S.engranajes.length - 1; i >= 0; i--) {
      const g = S.engranajes[i];
      if (g.quieto > 0 || S.pila >= pilaMax()) continue;
      if (Math.hypot(g.x - k.x, g.y - (k.y - 8)) < C.engranajes.radioRecogida + 18 * S.m.iman + r) {
        S.engranajes.splice(i, 1); S.pila++; SFX.coger();
        for (let j = 0; j < 6; j++) S.parts.push({ x: g.x, y: g.y, vx: (rnd() - .5) * 120, vy: -60 - rnd() * 80, vida: .4, t: 0, tipo: 'cobre' });
      }
    }
    // Aparición: tres primeros de uno en uno y cada vez más lejos; luego un goteo según el tercio.
    if (S.tutorial > 0) {
      if (!S.engranajes.length && S.pila + S.entregados >= 4 - S.tutorial) {
        S.tutorial--;
        if (S.tutorial > 0) ponerEngranaje(sitioLibre(260 + (3 - S.tutorial) * 90));
      }
    } else if (S.t >= S.sigEngr && S.engranajes.length < C.engranajes.enSueloMaximo[tr]) {
      ponerEngranaje(sitioLibre()); S.sigEngr = S.t + C.engranajes.cadaAparicion;
    }
    // Entrega en la forja.
    if (S.pila > 0 && dist(k, L.forja) < C.forja.radioEntrega + r) entregar();
    // La forja se enfría.
    S.calor -= C.forja.enfriamiento[tr] * Math.pow(.8, S.m.fuelle) * dt;
    S.destello = Math.max(0, S.destello - dt * 1.6);
    if (S.calor <= 0) { S.calor = 0; terminar('frio'); return; }
    // Vapor.
    if (!S.vaporOn && (S.entregados + S.pila >= C.vapor.primeroTrasEntregados || S.t >= C.vapor.primeroComoTarde)) { S.vaporOn = true; S.sigVapor = S.t + .6; S.primerVapor = true; }
    if (S.vaporOn && S.t >= S.sigVapor) {
      const libres = L.rejillas.filter(p => !S.vapores.some(v => v.p === p) && dist(p, L.forja) > 90);
      if (libres.length) {
        // A menudo, la rejilla más cercana a donde va Kinzo (obliga a leer el aviso).
        const objetivo = { x: k.x + k.vx * .6, y: k.y + k.vy * .6 };
        libres.sort((a, b) => dist(a, objetivo) - dist(b, objetivo));
        const p = S.primerVapor ? libres[Math.min(2, libres.length - 1)] : rnd() < .55 ? libres[0] : libres[Math.floor(rnd() * libres.length)];
        const aviso = S.primerVapor ? 2.4 : C.vapor.aviso[tr] + .3 * S.m.oido;
        S.vapores.push({ p, fase: 'aviso', t: 0, aviso }); SFX.silbido(aviso); S.primerVapor = false;
      }
      S.sigVapor = S.t + C.vapor.cada[tr] * (.8 + rnd() * .4);
    }
    for (let i = S.vapores.length - 1; i >= 0; i--) {
      const v = S.vapores[i]; v.t += dt;
      if (v.fase === 'aviso' && v.t >= v.aviso) { v.fase = 'chorro'; v.t = 0; SFX.vapor(); }
      if (v.fase === 'chorro') {
        if (rnd() < dt * 40) S.parts.push({ x: v.p.x + (rnd() - .5) * 40, y: v.p.y, vx: (rnd() - .5) * 40, vy: -120 - rnd() * 120, vida: .9, t: 0, tipo: 'vapor', r: 10 + rnd() * 14 });
        const dv = Math.hypot(k.x - v.p.x, (k.y - 10 - v.p.y) * 1.2) - (C.vapor.radio + r * .6);
        if (dv < 0) { if (k.inv <= 0) v.toco = true; golpe(v.p); }
        v.roce = Math.min(v.roce ?? 1e9, dv);
        if (v.t >= C.vapor.duracion) {
          // «¡Por los pelos!»: el chorro te rozó sin tocarte.
          if (!v.toco && v.roce >= 0 && v.roce < C.porLosPelos.margen && k.inv <= 0) {
            const pts = Math.round(C.porLosPelos.puntos * S.multRango); S.puntos += pts; S.st.pelos++;
            texto(k.x, k.y - 96, '¡Por los pelos!', '#9ff3e4', `+${pts}`); SFX.pelos(); vibrar(15);
          }
          S.vapores.splice(i, 1);
        }
      }
    }
    // Chispas que cruzan en línea recta.
    if (S.t >= C.chispas.empiezan && S.t >= S.sigChispa) {
      const lado = Math.floor(rnd() * 4), a = L.area, m = 10;
      const o = [{ x: a.x0 - m, y: lerp(a.y0, a.y1, rnd()) }, { x: a.x1 + m, y: lerp(a.y0, a.y1, rnd()) }, { x: lerp(a.x0, a.x1, rnd()), y: a.y0 - m }, { x: lerp(a.x0, a.x1, rnd()), y: a.y1 + m }][lado];
      const fin = { x: k.x + (rnd() - .5) * 160, y: k.y + (rnd() - .5) * 160 };
      const ang = Math.atan2(fin.y - o.y, fin.x - o.x);
      S.chispas.push({ x: o.x, y: o.y, a: ang, t: 0, aviso: C.chispas.aviso[tr], viva: false, rastro: [] });
      S.sigChispa = S.t + C.chispas.cada[tr] * (.8 + rnd() * .4);
    }
    for (let i = S.chispas.length - 1; i >= 0; i--) {
      const c = S.chispas[i]; c.t += dt;
      if (!c.viva) { if (c.t >= c.aviso) { c.viva = true; SFX.chispa(); } continue; }
      c.x += Math.cos(c.a) * C.chispas.velocidad * dt; c.y += Math.sin(c.a) * C.chispas.velocidad * dt;
      c.rastro.unshift({ x: c.x, y: c.y }); if (c.rastro.length > 10) c.rastro.pop();
      if (Math.hypot(k.x - c.x, k.y - 22 - c.y) < C.chispas.radio + r) golpe(c);
      if (c.x < -60 || c.x > W + 60 || c.y < L.top - 60 || c.y > H + 60) S.chispas.splice(i, 1);
    }
    // Ratas de hollín: pasean, te persiguen si vas cargado, roban y huyen con el botín.
    const R = C.ratas;
    if (S.t >= S.sigRata && S.ratas.length < R.maximas[tr]) {
      const izq = rnd() < .5, a = L.area;
      S.ratas.push({ x: izq ? a.x0 - 10 : a.x1 + 10, y: lerp(a.y0 + 40, a.y1 - 40, rnd()), vx: 0, vy: 0, dir: izq ? 1 : -1, modo: 'vaga', meta: sitioLibre(60), lleva: 0, paso: 0, t: 0 });
      S.sigRata = S.t + R.cada * (.8 + rnd() * .4);
    }
    for (let i = S.ratas.length - 1; i >= 0; i--) {
      const ra = S.ratas[i]; ra.t += dt;
      const dK = dist(ra, k);
      if (ra.modo !== 'huye') ra.modo = S.pila >= R.persigueDesde && dK < R.vision && k.inv <= 0 ? 'persigue' : 'vaga';
      let obj, vel;
      if (ra.modo === 'huye') { obj = { x: ra.x < W / 2 ? -80 : W + 80, y: ra.y }; vel = R.velocidadHuye; }
      else if (ra.modo === 'persigue') { obj = k; vel = R.velocidadPersigue; }
      else { if (dist(ra, ra.meta) < 20 || ra.t > 6) { ra.meta = sitioLibre(60); ra.t = 0; } obj = ra.meta; vel = R.velocidad; }
      const ang = Math.atan2(obj.y - ra.y, obj.x - ra.x);
      ra.vx = lerp(ra.vx, Math.cos(ang) * vel, Math.min(1, dt * 6)); ra.vy = lerp(ra.vy, Math.sin(ang) * vel, Math.min(1, dt * 6));
      ra.x += ra.vx * dt; ra.y += ra.vy * dt; ra.paso += dt * 18;
      if (Math.abs(ra.vx) > 10) ra.dir = Math.sign(ra.vx);
      if (ra.modo !== 'huye') {
        ra.y = clamp(ra.y, L.area.y0 + 10, L.area.y1 - 6);
        const df = dist(ra, L.forja);
        if (df < R.distanciaForja) { const a2 = Math.atan2(ra.y - L.forja.y, ra.x - L.forja.x); ra.x = L.forja.x + Math.cos(a2) * R.distanciaForja; ra.y = L.forja.y + Math.sin(a2) * R.distanciaForja; }
      }
      const toca = Math.hypot(ra.x - k.x, ra.y - (k.y - 6)) < R.radio + r;
      if (toca && ra.modo !== 'huye' && S.pila > 0 && k.inv <= 0) {
        // Roba: se lleva engranajes y sale corriendo hacia el borde más cercano.
        const n = Math.min(R.roba, S.pila); S.pila -= n; ra.lleva = n; ra.modo = 'huye'; k.inv = .6;
        texto(k.x, k.y - 90, `¡Rata! −${n}`, '#ff8f7a'); SFX.rata(); vibrar(40);
      } else if (toca && ra.modo === 'huye' && ra.lleva > 0) {
        // La alcanzas: suelta el botín (se puede recoger).
        for (let j = 0; j < ra.lleva; j++) { const a3 = rnd() * TAU, v3 = 90 + rnd() * 90; ponerEngranaje({ x: ra.x, y: ra.y }, { x: Math.cos(a3) * v3, y: Math.sin(a3) * v3 }); }
        S.st.rescatados += ra.lleva; texto(ra.x, ra.y - 40, '¡Recuperados!', '#9ff3e4', `+${ra.lleva}`); SFX.pelos(); vibrar(20);
        ra.lleva = 0;
      }
      if (ra.x < -100 || ra.x > W + 100) {
        if (ra.lleva) texto(clamp(ra.x, 80, W - 80), ra.y - 30, 'Se escapó', '#c9a98a', `−${ra.lleva}`);
        S.ratas.splice(i, 1);
      }
    }
    // Partículas y textos.
    for (let i = S.parts.length - 1; i >= 0; i--) { const p = S.parts[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.tipo === 'brasa' || p.tipo === 'cobre') p.vy += 420 * dt; else { p.vx *= .97; p.r += dt * 18; } if (p.t > p.vida) S.parts.splice(i, 1); }
    for (let i = S.textos.length - 1; i >= 0; i--) { const t = S.textos[i]; t.t += dt; t.y -= dt * 40; if (t.t > 1.2) S.textos.splice(i, 1); }
    S.temblor = Math.max(0, S.temblor - dt);
    if (S.banner) { S.banner.t += dt; if (S.banner.t > 2.2) S.banner = null; }
    comprobarRetos();
    if (S.t >= C.partida.duracion) { terminar('tiempo'); return; }
    if (S.pendiente && S.modo === 'juego') abrirMejoras();
  }

  // ---------- dibujo dinámico ----------
  function dibujar(ahora) {
    prepGear();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d0805'; ctx.fillRect(0, 0, cv.width, cv.height);
    const sh = S.temblor > 0 ? (rnd() - .5) * 10 * S.temblor : 0;
    ctx.setTransform(dpr * esc, 0, 0, dpr * esc, dpr * (offX + sh * esc), dpr * offY);
    if (fondo) ctx.drawImage(fondo, 0, 0, W, H);
    const fl = .85 + Math.sin(ahora / 130) * .05 + Math.sin(ahora / 47) * .03;
    // Forja: brillo según el calor.
    const kc = S.calor / C.forja.calorMaximo;
    halo(ctx, L.forja.x, L.forja.y, 120 + 60 * kc, `rgba(255,${Math.round(90 + 60 * kc)},30,${(.18 + .4 * kc + S.destello * .3) * fl})`);
    if (S.modo === 'juego' && S.pila > 0) { ctx.strokeStyle = `rgba(255,190,90,${.35 + .25 * Math.sin(ahora / 160)})`; ctx.setLineDash([8, 10]); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(L.forja.x, L.forja.y + 8, C.forja.radioEntrega + 6, (C.forja.radioEntrega + 6) * .6, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    if (listo(IMG.taller)) { const tw = 150, th = tw * IMG.taller.naturalHeight / IMG.taller.naturalWidth; ctx.globalAlpha = .9; ctx.drawImage(IMG.taller, L.forja.x - tw / 2 - (L.vertical ? 0 : 6), L.forja.y - th - 18, tw, th); ctx.globalAlpha = 1; }
    if (IMG.stone.complete && IMG.stone.naturalWidth) {
      const w = 104, h = w * IMG.stone.naturalHeight / IMG.stone.naturalWidth;
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(L.forja.x, L.forja.y + h * .32, w * .5, w * .16, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = .55 + .45 * kc; ctx.drawImage(IMG.stone, L.forja.x - w / 2, L.forja.y - h * .62, w, h); ctx.globalAlpha = 1;
      if (S.destello > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = S.destello * .7; ctx.drawImage(IMG.stone, L.forja.x - w / 2, L.forja.y - h * .62, w, h); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
      barraCalor(L.forja.x, L.forja.y - h * .62 - 14, 90);
    }
    // Vapor: aviso (silbido, rejilla que brilla y círculo que se cierra) y chorro.
    for (const v of S.vapores) {
      const R = C.vapor.radio;
      if (v.fase === 'aviso') {
        const k = v.t / v.aviso;
        ctx.save(); ctx.translate(v.p.x, v.p.y); ctx.scale(1, .62);
        ctx.strokeStyle = `rgba(255,120,60,${.45 + .4 * k})`; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -ahora / 30;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = `rgba(255,110,50,${.08 + .18 * k})`; ctx.beginPath(); ctx.arc(0, 0, R * k, 0, TAU); ctx.fill();
        ctx.restore();
        if (rnd() < .4) S.parts.push({ x: v.p.x + (rnd() - .5) * 30, y: v.p.y, vx: (rnd() - .5) * 20, vy: -40 - rnd() * 40, vida: .5, t: 0, tipo: 'vapor', r: 4 + rnd() * 5 });
      } else {
        const k = v.t / C.vapor.duracion, a = Math.sin(Math.min(1, k) * Math.PI);
        ctx.save(); ctx.translate(v.p.x, v.p.y); ctx.scale(1, .62);
        const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, R); gr.addColorStop(0, `rgba(240,235,225,${.55 * a})`); gr.addColorStop(1, 'rgba(240,235,225,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.restore();
      }
    }
    // Engranajes del suelo (ordenados con Kinzo por profundidad).
    const cosas = S.engranajes.map(g => ({ y: g.y, f: () => engranajeSuelo(g, ahora) }));
    cosas.push({ y: S.k.y, f: () => kinzo(S.k, ahora) });
    for (const ra of S.ratas) cosas.push({ y: ra.y, f: () => rata(ra, ahora) });
    cosas.sort((a, b) => a.y - b.y).forEach(c => c.f());
    // Vapor (partículas) y chispas.
    for (const p of S.parts) {
      const k = 1 - p.t / p.vida;
      if (p.tipo === 'vapor') { ctx.fillStyle = `rgba(230,225,215,${.32 * k})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const p of S.parts) {
      const k = 1 - p.t / p.vida;
      if (p.tipo === 'brasa') { ctx.fillStyle = `rgba(255,${140 + Math.round(80 * k)},40,${k})`; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); }
      if (p.tipo === 'cobre') { ctx.fillStyle = `rgba(230,150,90,${k})`; ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); }
    }
    for (const c of S.chispas) {
      if (!c.viva) {
        const k = c.t / c.aviso;
        ctx.strokeStyle = `rgba(255,170,60,${.15 + .3 * k})`; ctx.setLineDash([4, 12]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.cos(c.a) * 2000, c.y + Math.sin(c.a) * 2000); ctx.stroke(); ctx.setLineDash([]);
        halo(ctx, clamp(c.x, 8, W - 8), clamp(c.y, L.top, H - 8), 26 + 12 * Math.sin(ahora / 60), 'rgba(255,170,60,.8)');
        continue;
      }
      c.rastro.forEach((p, i) => { ctx.fillStyle = `rgba(255,${200 - i * 12},${80 - i * 6},${1 - i / 10})`; ctx.beginPath(); ctx.arc(p.x, p.y, C.chispas.radio * (1 - i / 12), 0, TAU); ctx.fill(); });
      halo(ctx, c.x, c.y, 34, 'rgba(255,200,90,.7)');
      ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.moveTo(c.x + Math.cos(c.a) * 12, c.y + Math.sin(c.a) * 12); ctx.lineTo(c.x + Math.cos(c.a + 2.4) * 7, c.y + Math.sin(c.a + 2.4) * 7); ctx.lineTo(c.x + Math.cos(c.a - 2.4) * 7, c.y + Math.sin(c.a - 2.4) * 7); ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    // Indicador sin texto para el primer minuto: flecha sobre el engranaje o la forja.
    if (S.modo === 'juego' && S.entregas < 2) {
      const obj = S.pila > 0 ? { x: L.forja.x, y: L.forja.y - 110 } : S.engranajes[0] ? { x: S.engranajes[0].x, y: S.engranajes[0].y - 34 } : null;
      if (obj) flecha(obj.x, obj.y + Math.sin(ahora / 180) * 6);
    }
    // Textos flotantes.
    for (const t of S.textos) {
      const a = 1 - t.t / 1.2;
      ctx.font = '900 30px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = `rgba(40,16,4,${a})`; ctx.fillStyle = t.col; ctx.globalAlpha = a;
      ctx.strokeText(t.s, t.x, t.y); ctx.fillText(t.s, t.x, t.y);
      if (t.extra) { ctx.font = '900 22px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#3fe0c8'; ctx.strokeText(t.extra, t.x, t.y + 26); ctx.fillText(t.extra, t.x, t.y + 26); }
      ctx.globalAlpha = 1;
    }
    // Noche: viñeta y halos de farola.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (viñeta) ctx.drawImage(viñeta, 0, 0);
    ctx.setTransform(dpr * esc, 0, 0, dpr * esc, dpr * offX, dpr * offY);
    ctx.globalCompositeOperation = 'lighter';
    for (const f of L.farolas) halo(ctx, f.x, f.y - 48, 46 * fl, 'rgba(255,170,70,.35)');
    ctx.globalCompositeOperation = 'source-over';
    if (S.modo === 'juego' || S.modo === 'pausa' || S.modo === 'fin' || S.modo === 'mejora') hud();
    if (joy.id !== null) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.strokeStyle = 'rgba(255,210,150,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 56, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,170,80,.45)'; ctx.beginPath(); ctx.arc(joy.ox + joy.dx * 56, joy.oy + joy.dy * 56, 22, 0, TAU); ctx.fill();
    }
  }
  function barraCalor(x, y, w) {
    const k = S.calor / C.forja.calorMaximo;
    ctx.fillStyle = 'rgba(20,10,4,.85)'; redondo(ctx, x - w / 2 - 2, y - 2, w + 4, 12, 6); ctx.fill();
    const gr = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, '#7a2a0a'); gr.addColorStop(.5, '#ff7a1a'); gr.addColorStop(1, '#ffe08a');
    ctx.fillStyle = k < .25 ? '#6a8aa0' : gr; redondo(ctx, x - w / 2, y, Math.max(6, w * k), 8, 4); ctx.fill();
  }
  function engranajeSuelo(g, ahora) {
    const s = 34 * (g.quieto > 0 ? 1 : .9 + .1 * g.nace);
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(g.x, g.y + 9, s * .45, s * .16, 0, 0, TAU); ctx.fill();
    const by = g.y - 6 + (g.vx || g.vy ? 0 : Math.sin(ahora / 300 + g.rot) * 2);
    if (!g.quieto && !(g.vx || g.vy)) halo(ctx, g.x, by, 30, 'rgba(255,160,80,.14)');
    ctx.save(); ctx.translate(g.x, by); ctx.rotate(g.rot); ctx.globalAlpha = g.quieto > 0 ? .7 : 1;
    if (gearSprite) ctx.drawImage(gearSprite, -s / 2, -s / 2, s, s); else engranajeForma(ctx, 0, 0, s / 2, 8, '#b8693a', '#24170e');
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function flecha(x, y) {
    ctx.fillStyle = '#ffd08a'; ctx.strokeStyle = '#3a1a06'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y + 14); ctx.lineTo(x - 13, y - 2); ctx.lineTo(x - 5, y - 2); ctx.lineTo(x - 5, y - 16); ctx.lineTo(x + 5, y - 16); ctx.lineTo(x + 5, y - 2); ctx.lineTo(x + 13, y - 2); ctx.closePath();
    ctx.stroke(); ctx.fill();
  }

  // Rata de hollín: cuerpo bajo y largo, hocico afilado, orejas redondas, cola larga; ojos encendidos cuando persigue.
  function rata(ra, ahora) {
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(ra.x, ra.y + 2, 18, 5, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(ra.x, ra.y); ctx.scale(ra.dir, 1);
    const b = Math.sin(ra.paso) * 1.5;
    ctx.strokeStyle = '#6a4a42'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, -6); ctx.quadraticCurveTo(-30, -4 + Math.sin(ra.paso * .5) * 6, -36, -16); ctx.stroke();
    ctx.fillStyle = '#2a2320';
    for (const px of [-8, 6]) { ctx.fillRect(px - 2, -4 + (px > 0 ? b : -b), 4, 5); }
    ctx.fillStyle = '#3b3430'; ctx.beginPath(); ctx.ellipse(-1, -10 + b * .3, 15, 8.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5a504a'; ctx.beginPath(); ctx.ellipse(-2, -7 + b * .3, 10, 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3b3430'; ctx.beginPath(); ctx.moveTo(9, -15 + b * .3); ctx.lineTo(23, -9 + b * .3); ctx.lineTo(9, -5 + b * .3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c88a80'; ctx.beginPath(); ctx.arc(23, -9 + b * .3, 2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#4a403b'; ctx.beginPath(); ctx.arc(7, -18 + b * .3, 4.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8a6a62'; ctx.beginPath(); ctx.arc(7, -18 + b * .3, 2.4, 0, TAU); ctx.fill();
    const caza = ra.modo === 'persigue';
    if (caza) halo(ctx, 14, -12, 9, 'rgba(255,120,40,.7)');
    ctx.fillStyle = caza ? '#ffb347' : '#d8c8b0'; ctx.beginPath(); ctx.arc(14, -12 + b * .3, 1.8, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(210,190,170,.6)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(20, -9); ctx.lineTo(28, -12); ctx.moveTo(20, -8); ctx.lineTo(28, -6); ctx.stroke();
    ctx.restore();
    if (ra.lleva) {
      for (let j = 0; j < ra.lleva; j++) {
        ctx.save(); ctx.translate(ra.x - ra.dir * 3, ra.y - 22 - j * 7); ctx.scale(1, .55); ctx.rotate(ahora / 300 + j);
        if (gearSprite) ctx.drawImage(gearSprite, -10, -10, 20, 20); else engranajeForma(ctx, 0, 0, 10, 8, '#b8693a', '#24170e');
        ctx.restore();
      }
    }
  }
  // Personajes con sprite renderizado de su modelo 3D (Pikra, Tic); Kinzo, dibujado en código.
  function cuerpo(id, mueve, ph) {
    const P = C.personajes[id], im = SPRITE[id];
    if (!P?.sprite) return cuerpoKinzo(mueve, ph);
    if (!listo(im)) return id === 'pikra' ? cuerpoPikra(mueve, ph) : engranajeForma(ctx, 0, -18, 18, 8, '#b8693a', '#24170e');
    const h = P.alto, w = h * im.naturalWidth / im.naturalHeight;
    ctx.save(); ctx.rotate(mueve ? Math.sin(ph) * .07 : 0); ctx.scale(1, mueve ? 1 - Math.abs(Math.cos(ph)) * .04 : 1);
    ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore();
  }
  function cuerpoKinzo(mueve, ph) {
    const piernaA = mueve ? Math.sin(ph) * 5 : 0;
    // Sandalias y piernas.
    for (const [lx, off] of [[-6, piernaA], [6, -piernaA]]) {
      ctx.fillStyle = '#2e2018'; redondo(ctx, lx - 4, -16 + off * .3, 8, 14, 3); ctx.fill();
      ctx.fillStyle = '#b07440'; redondo(ctx, lx - 5, -3 + off * .5, 10, 4, 2); ctx.fill();
      ctx.fillStyle = '#6a8a2a'; ctx.fillRect(lx - 3, -4 + off * .5, 6, 2);
    }
    // Pantalón abombado.
    ctx.fillStyle = '#3a2a1e'; ctx.beginPath(); ctx.moveTo(-11, -22); ctx.quadraticCurveTo(-13, -11, -8, -11); ctx.lineTo(8, -11); ctx.quadraticCurveTo(13, -11, 11, -22); ctx.closePath(); ctx.fill();
    // Brazos (verdes) con manga roja.
    const brazo = mueve ? Math.sin(ph) * 4 : 0;
    for (const [s, o] of [[-1, brazo], [1, -brazo]]) {
      ctx.fillStyle = '#a3201c'; redondo(ctx, s * 12 - 3, -34 + o * .2, 6, 11, 3); ctx.fill();
      ctx.fillStyle = '#5fa83a'; ctx.beginPath(); ctx.ellipse(s * 12, -21 + o * .4, 3.2, 3.6, 0, 0, TAU); ctx.fill();
    }
    // Chaqueta roja de armadura ligera.
    ctx.fillStyle = '#c42a22'; ctx.beginPath(); ctx.moveTo(-11, -36); ctx.lineTo(11, -36); ctx.lineTo(12, -21); ctx.lineTo(-12, -21); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7e1510'; ctx.lineWidth = 1.2; for (const yy of [-31, -27]) { ctx.beginPath(); ctx.moveTo(-10, yy); ctx.lineTo(10, yy); ctx.stroke(); }
    ctx.fillStyle = '#d8423a'; ctx.fillRect(-11, -24, 22, 3); // fajín
    ctx.fillStyle = '#8f1a14'; ctx.fillRect(-3, -24, 6, 8);   // faldón
    // Cabeza, orejas largas, ojos claros.
    ctx.fillStyle = '#5fa83a'; ctx.beginPath(); ctx.moveTo(-9, -45); ctx.lineTo(-24, -50); ctx.lineTo(-8, -39); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, -45); ctx.lineTo(24, -50); ctx.lineTo(8, -39); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3f7d25'; ctx.beginPath(); ctx.moveTo(-10, -44); ctx.lineTo(-20, -48); ctx.lineTo(-9, -41); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10, -44); ctx.lineTo(20, -48); ctx.lineTo(9, -41); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6cb544'; ctx.beginPath(); ctx.ellipse(0, -43, 10, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e6efd8'; ctx.beginPath(); ctx.ellipse(-4, -44, 2.8, 2.4, 0, 0, TAU); ctx.ellipse(4, -44, 2.8, 2.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5a6a50'; ctx.fillRect(-3.6, -44.6, 1.6, 1.6); ctx.fillRect(4.4, -44.6, 1.6, 1.6);
    ctx.strokeStyle = '#2e5a1a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(1, -40, 3.5, .2, Math.PI - .5); ctx.stroke();
    // Sombrero de seta.
    ctx.fillStyle = '#7a1210'; ctx.beginPath(); ctx.ellipse(0, -50, 20, 4.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d42a20'; ctx.beginPath(); ctx.ellipse(0, -51, 20, 15, 0, Math.PI, TAU); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.ellipse(-6, -60, 9, 4, -.3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f3ead6';
    for (const [mx, my, mr] of [[-11, -55, 2.6], [-3, -62, 2.2], [6, -58, 3], [13, -53, 2], [-15, -52, 1.6], [1, -54, 1.8]]) { ctx.beginPath(); ctx.ellipse(mx, my, mr, mr * .8, 0, 0, TAU); ctx.fill(); }
  }
  // Pikra dibujado en código (de su ficha): goblin verde claro, gorra ocre, flequillo, túnica verde agua, mandil de cuero y llave inglesa.
  function cuerpoPikra(mueve, ph) {
    const pa = mueve ? Math.sin(ph) * 5 : 0;
    for (const [lx, off] of [[-6, pa], [6, -pa]]) {
      ctx.fillStyle = '#4c6e60'; redondo(ctx, lx - 4, -16 + off * .3, 8, 13, 3); ctx.fill();
      ctx.fillStyle = '#5a3a22'; redondo(ctx, lx - 5.5, -4 + off * .5, 11, 6, 3); ctx.fill();
    }
    ctx.fillStyle = '#5f8f7a'; ctx.beginPath(); ctx.moveTo(-11, -22); ctx.quadraticCurveTo(-12, -12, -7, -12); ctx.lineTo(7, -12); ctx.quadraticCurveTo(12, -12, 11, -22); ctx.closePath(); ctx.fill();
    const br = mueve ? Math.sin(ph) * 4 : 0;
    // Brazo trasero y delantero con la llave inglesa.
    ctx.fillStyle = '#4f9c86'; redondo(ctx, -15, -34 - br * .2, 6, 11, 3); ctx.fill();
    ctx.fillStyle = '#86b85a'; ctx.beginPath(); ctx.ellipse(-12, -21 - br * .4, 3.2, 3.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#4f9c86'; redondo(ctx, 9, -34 + br * .2, 6, 11, 3); ctx.fill();
    ctx.save(); ctx.translate(12, -21 + br * .4); ctx.rotate(-.5);
    ctx.fillStyle = '#9aa3a0'; ctx.fillRect(-1.8, -2, 3.6, 16); ctx.beginPath(); ctx.arc(0, 15, 4.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5f8f7a'; ctx.fillRect(-1.6, 15, 3.2, 5); ctx.fillStyle = '#c8713c'; ctx.fillRect(-2, -2, 4, 5);
    ctx.restore();
    ctx.fillStyle = '#86b85a'; ctx.beginPath(); ctx.ellipse(12, -21 + br * .4, 3.2, 3.6, 0, 0, TAU); ctx.fill();
    // Túnica y mandil de cuero con bolsillo.
    ctx.fillStyle = '#4f9c86'; ctx.beginPath(); ctx.moveTo(-11, -36); ctx.lineTo(11, -36); ctx.lineTo(12, -21); ctx.lineTo(-12, -21); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9a6234'; ctx.beginPath(); ctx.moveTo(-7, -33); ctx.lineTo(7, -33); ctx.lineTo(8, -15); ctx.lineTo(-8, -15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6e4220'; ctx.fillRect(-4, -26, 8, 5); ctx.fillStyle = '#c8713c'; ctx.fillRect(-7, -33, 14, 2);
    // Cabeza, orejas muy largas, ojos entornados.
    ctx.fillStyle = '#86b85a'; ctx.beginPath(); ctx.moveTo(-9, -45); ctx.lineTo(-27, -52); ctx.lineTo(-8, -39); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, -45); ctx.lineTo(27, -52); ctx.lineTo(8, -39); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5f9a3e'; ctx.beginPath(); ctx.moveTo(-10, -44); ctx.lineTo(-22, -49); ctx.lineTo(-9, -41); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10, -44); ctx.lineTo(22, -49); ctx.lineTo(9, -41); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9cc865'; ctx.beginPath(); ctx.ellipse(0, -43, 10, 9, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2e4a1a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-6, -43); ctx.lineTo(-2, -42.5); ctx.moveTo(2.5, -42.5); ctx.lineTo(6.5, -43); ctx.stroke();
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(1, -39.5, 3, .3, Math.PI - .4); ctx.stroke();
    // Flequillo y gorra ocre con visera.
    ctx.fillStyle = '#c98a3e'; ctx.beginPath(); ctx.moveTo(-10, -48); ctx.lineTo(-7, -42); ctx.lineTo(-4, -47); ctx.lineTo(-1, -41); ctx.lineTo(3, -47); ctx.lineTo(7, -43); ctx.lineTo(10, -48); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b8823e'; ctx.beginPath(); ctx.ellipse(4, -49, 15, 3.5, -.08, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d39a52'; ctx.beginPath(); ctx.ellipse(0, -50, 12.5, 11, 0, Math.PI, TAU); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.ellipse(-4, -57, 6, 2.6, -.3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8a5a2a'; ctx.beginPath(); ctx.arc(0, -60.5, 2.2, 0, TAU); ctx.fill();
  }
  // Kinzo dibujado en código: goblin verde, sombrero de seta roja con motas, chaqueta roja, pantalón oscuro, sandalias.
  function kinzo(k, ahora) {
    const r = radioK(), mueve = Math.hypot(k.vx, k.vy) > 20, ph = k.paso, bob = mueve ? Math.abs(Math.sin(ph)) * 3 : Math.sin(ahora / 500) * 1;
    ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.beginPath(); ctx.ellipse(k.x, k.y + 2, r, r * .38, 0, 0, TAU); ctx.fill();
    if (k.inv > 0 && Math.floor(ahora / 80) % 2) ctx.globalAlpha = .45;
    ctx.save(); ctx.translate(k.x, k.y - bob); ctx.scale(k.dir * 1.15, 1.15); ctx.rotate(k.incl * .08 * k.dir);
    cuerpo(S.pj, mueve, ph);
    ctx.restore();
    // Pila de engranajes sobre el sombrero: se balancea más cuanto más alta (y más ancho es el blanco).
    const n = S.pila, gs = 24, base = k.y - bob - (C.personajes[S.pj]?.altura || 70);
    for (let i = 0; i < n; i++) {
      const sway = k.incl * i * i * .45 + Math.sin(ahora / 260 + i * .7) * i * .35, jit = (i % 2 ? 1 : -1) * Math.min(4, n * .25);
      const x = k.x + sway + jit, y = base - i * 9;
      ctx.save(); ctx.translate(x, y); ctx.scale(1, .55); ctx.rotate(i * .6 + ahora / 2000);
      if (gearSprite) ctx.drawImage(gearSprite, -gs / 2, -gs / 2, gs, gs); else engranajeForma(ctx, 0, 0, gs / 2, 8, '#b8693a', '#24170e');
      ctx.restore();
    }
    if (n >= 2) {
      ctx.font = '900 17px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#2a1204'; ctx.fillStyle = '#3fe0c8';
      const ty = base - n * 9 - 14; ctx.strokeText(`×${n}`, k.x + k.incl * n * n * .45, ty); ctx.fillText(`×${n}`, k.x + k.incl * n * n * .45, ty);
    }
    ctx.globalAlpha = 1;
  }

  // HUD (en píxeles de pantalla, nítido en cualquier móvil).
  function hud() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pad = 12, s = Math.min(1.15, Math.max(.8, VW / 900));
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = `900 ${Math.round(30 * s)}px "Trebuchet MS", sans-serif`; ctx.lineWidth = 5; ctx.strokeStyle = '#1a0a02'; ctx.fillStyle = '#ffd08a';
    ctx.strokeText(String(S.puntos), pad, pad); ctx.fillText(String(S.puntos), pad, pad);
    const rest = Math.max(0, Math.ceil(C.partida.duracion - S.t)), mm = Math.floor(rest / 60), ss = String(rest % 60).padStart(2, '0');
    ctx.font = `700 ${Math.round(18 * s)}px "Trebuchet MS", sans-serif`; ctx.fillStyle = rest <= 20 ? '#ff9f6a' : '#f2d9b0';
    ctx.strokeText(`${mm}:${ss}`, pad, pad + 36 * s); ctx.fillText(`${mm}:${ss}`, pad, pad + 36 * s);
    // Récord siempre a la vista (o cuánto lo superas).
    if (S.record > 0) {
      const tw = ctx.measureText(`${mm}:${ss}`).width, rx = pad + tw + 14;
      ctx.font = `700 ${Math.round(14 * s)}px "Trebuchet MS", sans-serif`;
      const rt = S.batido ? `récord superado +${S.puntos - S.record}` : `récord ${S.record}`;
      ctx.fillStyle = S.batido ? '#3fe0c8' : '#b89a78'; ctx.lineWidth = 4;
      ctx.strokeText(rt, rx, pad + 39 * s); ctx.fillText(rt, rx, pad + 39 * s);
    }
    // Calor de la forja (barra superior con llama).
    const libre = VW - 100 - 132, bw = Math.max(90, Math.min(260, libre)), bx = VW < 640 ? 100 + (libre - bw) / 2 : (VW - bw) / 2, by = pad + 6, k = S.calor / C.forja.calorMaximo;
    ctx.fillStyle = 'rgba(20,10,4,.8)'; redondo(ctx, bx - 30, by - 6, bw + 38, 26, 13); ctx.fill();
    ctx.fillStyle = k < .25 ? '#8fb3c8' : '#ff8a2b'; ctx.beginPath(); ctx.moveTo(bx - 16, by + 14); ctx.quadraticCurveTo(bx - 26, by + 4, bx - 16, by - 3); ctx.quadraticCurveTo(bx - 14, by + 4, bx - 10, by + 2); ctx.quadraticCurveTo(bx - 6, by + 10, bx - 16, by + 14); ctx.fill();
    ctx.fillStyle = '#2a1608'; redondo(ctx, bx, by, bw, 14, 7); ctx.fill();
    const gr = ctx.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, '#7a2a0a'); gr.addColorStop(.6, '#ff7a1a'); gr.addColorStop(1, '#ffe08a');
    ctx.fillStyle = k < .25 && Math.floor(performance.now() / 250) % 2 ? '#6a8aa0' : gr; redondo(ctx, bx, by, Math.max(8, bw * k), 14, 7); ctx.fill();
    // Golpes que quedan (tuercas): se apagan con cada golpe sin entregar.
    const gm = golpesMax(), left = gm - S.golpes, ty = pad + 64 * s;
    for (let i = 0; i < gm; i++) {
      const x = pad + 12 + i * 26, y = ty + 10, on = i < left;
      ctx.beginPath(); for (let j = 0; j < 6; j++) { const a = j / 6 * TAU; ctx.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10); } ctx.closePath();
      ctx.fillStyle = on ? '#3fb5a3' : '#3a2a22'; ctx.fill(); ctx.strokeStyle = '#1a0a02'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, TAU); ctx.fillStyle = '#1a0a02'; ctx.fill();
    }
    // Racha: multiplicador por entregas seguidas sin golpe (el siguiente que cobrarás).
    const mr = multRacha();
    if (mr > 1) {
      ctx.font = `900 ${Math.round(18 * s)}px "Trebuchet MS", sans-serif`; ctx.lineWidth = 4; ctx.strokeStyle = '#1a0a02';
      ctx.fillStyle = mr >= 2 ? '#ffb347' : '#3fe0c8';
      const pulso = 1 + .06 * Math.sin(performance.now() / 120);
      ctx.save(); ctx.translate(pad, ty + 32); ctx.scale(pulso, pulso);
      ctx.strokeText(`Racha ×${mr}`, 0, 0); ctx.fillText(`Racha ×${mr}`, 0, 0); ctx.restore();
    }
    // Avisos grandes: nuevo récord, reto cumplido.
    if (S.banner) {
      const b = S.banner, a = Math.min(1, b.t * 5, (2.2 - b.t) * 3), sc = 1 + Math.max(0, .35 - b.t) * 1.5;
      ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.textAlign = 'center'; ctx.translate(VW / 2, VH * .24); ctx.scale(sc, sc);
      ctx.font = `900 ${Math.round(38 * s)}px "Trebuchet MS", sans-serif`; ctx.lineWidth = 7; ctx.strokeStyle = '#2a1204'; ctx.fillStyle = '#ffe08a';
      ctx.strokeText(b.s, 0, 0); ctx.fillText(b.s, 0, 0);
      if (b.sub) { ctx.font = `700 ${Math.round(18 * s)}px "Trebuchet MS", sans-serif`; ctx.lineWidth = 5; ctx.fillStyle = '#9ff3e4'; ctx.strokeText(b.sub, 0, 46 * s); ctx.fillText(b.sub, 0, 46 * s); }
      ctx.restore();
    }
  }

  // ---------- pantallas y bucle ----------
  const $ = s => document.querySelector(s);
  function mostrar(id) {
    for (const p of ['titulo', 'pausa', 'fin', 'mejora']) $('#' + p).hidden = p !== id;
    $('#hudBotones').hidden = !(S.modo === 'juego' || S.modo === 'pausa');
    document.body.classList.toggle('jugando', S.modo === 'juego');
    const b = $('#' + id)?.querySelector('button'); if (b) setTimeout(() => b.focus({ preventScroll: true }), 30);
  }
  function empezar() { audio(); AC?.resume?.(); nuevaPartida(); mostrar(null); document.body.classList.add('jugando'); $('#hudBotones').hidden = false; }
  function alternarPausa() {
    if (S.modo === 'juego') { S.modo = 'pausa'; joy.id = null; teclas.clear(); mostrar('pausa'); }
    else if (S.modo === 'pausa') { S.modo = 'juego'; mostrar(null); ultimo = performance.now(); }
  }
  function menu() { S.modo = 'titulo'; recordTitulo(); mostrar('titulo'); }
  function recordTitulo() {
    const r = numero(almacen.get('kinzo-record')); $('#recordTitulo').textContent = r ? `Récord: ${r}` : '';
    $('#rangoTitulo').textContent = textoRango(); pintarRetos($('#retosTitulo'), false);
  }
  $('#btnJugar').addEventListener('click', empezar);
  $('#btnOtra').addEventListener('click', empezar);
  $('#btnMenu').addEventListener('click', menu);
  $('#btnSalir').addEventListener('click', menu);
  $('#btnSeguir').addEventListener('click', alternarPausa);
  $('#btnPausa').addEventListener('click', alternarPausa);
  $('#soltar').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); soltar(); });
  const btnSon = $('#btnSonido');
  const pintarSon = () => { btnSon.textContent = silencio ? '×' : '♪'; btnSon.setAttribute('aria-label', silencio ? 'Sonido desactivado' : 'Sonido activado'); };
  btnSon.addEventListener('click', () => { silencio = !silencio; almacen.set('kinzo-silencio', silencio ? '1' : '0'); audio(); if (master) master.gain.value = silencio ? 0 : C.sonido.volumen; pintarSon(); });
  pintarSon();
  // Selección de personaje (se recuerda en este navegador).
  { const g = almacen.get('kinzo-pj'); S.pj = C.personajes[g] && !C.personajes[g].bloqueado ? g : 'kinzo'; }
  function elegirPj(id) { if (!C.personajes[id] || C.personajes[id].bloqueado) return; S.pj = id; almacen.set('kinzo-pj', id); pintarPersonajes(); }
  function pintarPersonajes() {
    const cont = $('#personajes'); cont.textContent = '';
    for (const [id, P] of Object.entries(C.personajes)) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pj' + (id === S.pj ? ' activo' : '');
      b.setAttribute('aria-pressed', id === S.pj ? 'true' : 'false'); b.dataset.pj = id;
      if (P.bloqueado) { b.disabled = true; b.classList.add('bloqueado'); }
      const c = document.createElement('canvas'); c.width = 120; c.height = 130;
      const g = c.getContext('2d');
      if (P.bloqueado) {
        engranajeForma(g, 60, 70, 34, 8, '#3a2a22', '#1e1209');
        g.fillStyle = '#8a6a48'; g.font = '900 40px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 60, 72);
      } else {
        g.translate(60, 122); g.scale(1.75, 1.75);
        const prev = ctx, pjPrev = S.pj; ctx = g; S.pj = id;
        try { cuerpo(id, false, 0); } finally { ctx = prev; S.pj = pjPrev; }
      }
      const n = document.createElement('strong'); n.textContent = P.nombre;
      const d = document.createElement('span'); d.textContent = P.desc;
      b.append(c, n, d); b.addEventListener('click', () => elegirPj(id)); cont.append(b);
    }
  }
  pintarPersonajes();
  Object.values(SPRITE).forEach(im => im.addEventListener('load', () => { if (S.modo === 'titulo') pintarPersonajes(); }));
  document.addEventListener('visibilitychange', () => { if (document.hidden && S.modo === 'juego') alternarPausa(); });
  addEventListener('resize', () => { if (S.modo === 'titulo') elegirMundo(); resize(); });

  let ultimo = performance.now();
  function bucle(ahora) {
    const dt = Math.min(.05, (ahora - ultimo) / 1000); ultimo = ahora;
    if (S.modo === 'juego') paso(dt);
    dibujar(ahora);
    requestAnimationFrame(bucle);
  }
  elegirMundo(); resize();
  Object.assign(S.k, { x: W / 2, y: lerp(L.area.y0, L.area.y1, .5) });
  S.calor = C.forja.calorInicial;
  recordTitulo();
  requestAnimationFrame(bucle);

  // Gancho de pruebas: solo con ?test en la URL (lectura del estado y avance simulado sin entrada).
  if (TEST) window.__kinzo = {
    elegir: i => elegirMejora(i),
    elegirPj: id => elegirPj(id),
    ponerRata: (x, y, modo = 'vaga') => { S.ratas.push({ x, y, vx: 0, vy: 0, dir: 1, modo, meta: { x, y }, lleva: 0, paso: 0, t: 0 }); },
    ratas: () => S.ratas.map(r => ({ x: r.x, y: r.y, modo: r.modo, lleva: r.lleva })),
    autoMejoras: on => { autoElegir = !!on; },
    meta: () => JSON.parse(JSON.stringify(META)),
    estado: () => ({ modo: S.modo, pj: S.pj, pilaMax: pilaMax(), mult: multTotal(), racha: S.racha, nivel: S.nivel, m: { ...S.m }, st: { ...S.st }, t: S.t, puntos: S.puntos, calor: S.calor, pila: S.pila, golpes: S.golpes, entregados: S.entregados, entregas: S.entregas,
      motivo: S.motivo, k: { x: S.k.x, y: S.k.y }, forja: { ...L.forja }, engranajes: S.engranajes.map(g => ({ x: g.x, y: g.y, quieto: g.quieto })),
      vapores: S.vapores.length, chispas: S.chispas.length, radio: radioK(), velocidad: velK(), mundo: { W, H, vertical: L.vertical } }),
    avanzar: (seg, pasoDt = 1 / 60) => { for (let t = 0; t < seg && S.modo === 'juego'; t += pasoDt) paso(pasoDt); },
    poner: (x, y) => { S.k.x = x; S.k.y = y; },
    darPila: n => { S.pila = n; },
    fijarCalor: v => { S.calor = v; },
    listaVapores: () => S.vapores.map(v => ({ x: v.p.x, y: v.p.y, fase: v.fase }))
  };
})();
