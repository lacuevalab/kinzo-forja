// Kinzo y los Engranajes — juego completo en canvas 2D. Sin librerías ni red: la plaza y el taller se dibujan
// en código; el engranaje y los personajes son imágenes (Kinzo y Pikra, hojas de sprites horneadas de sus modelos 3D).
(() => {
  'use strict';
  const C = window.KINZO_CONFIG;
  const Q = new URLSearchParams(location.search);
  const TEST = Q.has('test');
  // Contador anónimo: solo evento + fuente agregada. Sin identificador ni cookies.
  const FUENTE = (() => {
    const permitidas = ['instagram','tiktok','facebook','youtube','cults','whatsapp','prueba'];
    const u = (Q.get('utm_source') || '').toLowerCase();
    try {
      if (permitidas.includes(u)) sessionStorage.setItem('kinzo-fuente', u);
      return sessionStorage.getItem('kinzo-fuente') || (u ? 'otro' : 'directo');
    } catch { return permitidas.includes(u) ? u : (u ? 'otro' : 'directo'); }
  })();
  const contar = evento => {
    if (TEST || navigator.onLine === false || !/^https?:$/.test(location.protocol)) return;
    try {
      fetch('/api/contador', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ evento, fuente: FUENTE }), keepalive: true }).catch(() => {});
    } catch { /* el contador nunca rompe el juego */ }
  };
  let seed = (Number(Q.get('seed')) || Date.now()) % 2147483646 + 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const TAU = Math.PI * 2;

  // ---------- recursos ----------
  const cargar = src => { const i = new Image(); i.src = src; return i; };
  const IMG = { gear: cargar('assets/engranaje-cobre.png') };
  const SPRITE = {}; for (const [id, P] of Object.entries(C.personajes)) if (P.sprite) SPRITE[id] = cargar(P.sprite);
  const HOJA = {}; for (const [id, H] of Object.entries(C.hojas)) HOJA[id] = cargar(H.src);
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
    fondo = pintarFondo(); viñeta = pintarViñeta(); leerSafe(); medirBotones();
  }

  // ---------- trazado de la plaza ----------
  function trazar(W, H, vertical) {
    const top = vertical ? 170 : 150;
    const area = { x0: 34, y0: top + 16, x1: W - 34, y1: H - 34 };
    const taller = vertical ? { x: W / 2 - 40, y: H - 118 } : { x: 118, y: H * 0.62 };
    const ayudante = vertical ? { x: taller.x + 100, y: taller.y - 2 } : { x: taller.x + 92, y: taller.y - 6 }; // Pikra, junto a su banco
    const fr = (fx, fy) => ({ x: lerp(area.x0, area.x1, fx), y: lerp(area.y0, area.y1, fy) });
    const rejillas = (vertical
      ? [[.22, .1], [.78, .12], [.5, .3], [.18, .45], [.82, .5], [.42, .62], [.72, .74], [.24, .78]]
      : [[.34, .14], [.62, .1], [.88, .2], [.5, .45], [.78, .55], [.3, .7], [.6, .82], [.9, .84]]).map(([a, b]) => fr(a, b));
    const farolas = vertical
      ? [{ x: 40, y: top + 84 }, { x: W - 40, y: top + 84 }, { x: 40, y: H - 60 }, { x: W - 40, y: H - 60 }, { x: 40, y: H * .55 }, { x: W - 40, y: H * .55 }]
      : [{ x: 44, y: top + 78 }, { x: W - 44, y: top + 78 }, { x: 44, y: H - 50 }, { x: W - 44, y: H - 50 }, { x: W * .45, y: H - 26 }];
    return { vertical, top, area, taller, ayudante, rejillas, farolas };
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
    // Luz cálida del suelo bajo las farolas y el taller (horneada).
    for (const f of L.farolas) halo(g, f.x, f.y + 10, 170, 'rgba(255,150,60,.16)');
    halo(g, L.taller.x + 40, L.taller.y, 240, 'rgba(255,140,60,.12)');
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
    // Rótulo de decorado: la taberna de Borga (el Taller de Pikra está en la plaza).
    rotulo(g, W - anchoCasa * .5, base - 8, 'Taberna de Borga', 'jarra'); // a la derecha: a la izquierda queda el panel de puntos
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
  const S = { modo: 'titulo', t: 0, puntos: 0, pila: 0, golpes: 0, entregados: 0, entregas: 0, motivo: '',
    k: { x: 0, y: 0, dir: 1, paso: 0, inv: 0, incl: 0, vx: 0, vy: 0, imp: 0, recarga: 0, ix: 0, iy: 0, aturdido: 0, prot: 0 },
    engranajes: [], vapores: [], chispas: [], parts: [], textos: [], tutorial: 0, sigEngr: 0, sigVapor: 0, sigChispa: 0, vaporOn: false, temblor: 0, destello: 0 };
  // Modo de juego (v5): «rapido» (60 s, el principal) o «jornada» (3 min). S.mj guarda el elegido.
  const MJ = () => C.modos[S.mj] || C.modos[C.modoInicial];
  const duracion = () => MJ().duracion + MJ().turnoPorNivel * (S.m?.turno || 0);
  // Protegido: tras un golpe (parpadea), durante el impulso o recién aturdido; en la prórroga no hay peligros.
  const protegido = () => S.k.inv > 0 || S.k.prot > 0 || !!S.prorroga;
  const tercio = () => (S.t < duracion() / 3 ? 0 : S.t < duracion() * 2 / 3 ? 1 : 2);
  const radioEntrega = () => C.taller.radioEntrega + C.taller.mesaPorNivel * (S.m?.mesa || 0);
  const radioK = () => C.kinzo.radio - (C.personajes[S.pj]?.radioMenos || 0) + C.kinzo.radioPorEngranaje * S.pila;
  const radioVapor = () => C.vapor.radio + radioK() * .6;
  const velK = () => C.kinzo.velocidad * (C.personajes[S.pj]?.velocidad || 1) * Math.max(C.kinzo.velocidadMinima, 1 - C.kinzo.frenoPorEngranaje * Math.pow(.72, S.m.botas) * S.pila);
  const vibrar = p => { try { navigator.vibrate?.(p); } catch { /* sin vibración */ } };

  // ---------- mejoras de la partida (1 de 3, estilo Vampire Survivors) ----------
  const MEJORAS = {
    iman:     { nombre: 'Imán de cobre',      max: 3, desc: n => `Recoges engranajes desde más lejos (nivel ${n})` },
    botas:    { nombre: 'Sandalias ligeras',  max: 3, desc: () => 'La pila te frena menos' },
    sombrero: { nombre: 'Sombrero ancho',     max: 2, desc: () => 'Caben 3 engranajes más en la pila' },
    mesa:     { nombre: 'Mesa ancha',         max: 2, desc: () => 'Entregas en el taller desde más lejos' },
    turno:    { nombre: 'Turno largo',        max: 2, desc: () => `La partida dura ${MJ().turnoPorNivel} segundos más` },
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
  // Textos de cada tipo de reto; los niveles de cada modo están en config.js (retos).
  const RETOS = {
    pila:     { txt: n => `Entrega una pila de ${n}`, stat: 'pilaMax' },
    pelos:    { txt: n => `Esquiva ${n} vapores por los pelos`, stat: 'pelos' },
    racha:    { txt: n => `Haz ${n} entregas seguidas sin golpe`, stat: 'rachaMax' },
    aguanta:  { txt: n => `Aguanta ${n} segundos`, stat: 't' },
    puntos:   { txt: n => `Consigue ${n} puntos`, stat: 'puntos' },
    mejoras:  { txt: n => `Elige ${n} mejoras en una partida`, stat: 'mejoras' },
    ratas:    { txt: n => `Recupera ${n} engranajes de las ratas`, stat: 'rescatados' },
    esquivas: { txt: n => `Libra ${n} peligros con el impulso`, stat: 'esquivas' }
  };
  // Récord y retos guardados por modo. La jornada conserva las claves de antes (v1–v4 eran de 3 minutos).
  const CLAVE = { rapido: { record: 'kinzo-record-rapido', meta: 'kinzo-meta-rapido' }, jornada: { record: 'kinzo-record', meta: 'kinzo-meta' } };
  function leerMeta(mj) {
    const niveles = C.retos[mj];
    let m = null; try { m = JSON.parse(almacen.get(CLAVE[mj].meta) || 'null'); } catch { /* corrupto */ }
    if (!m || !Array.isArray(m.retos)) m = { rango: 0, retos: [] };
    m.mj = mj; m.rango = numero(m.rango);
    m.retos = m.retos.filter(r => r && RETOS[r.tipo] && niveles[r.tipo] && numero(r.n) > 0).map(r => ({ tipo: r.tipo, n: numero(r.n) })).slice(0, 3);
    while (m.retos.length < 3) m.retos.push(nuevoReto(m));
    return m;
  }
  function nuevoReto(m) {
    const usados = new Set(m.retos.map(r => r.tipo)), libres = Object.keys(C.retos[m.mj]).filter(t => RETOS[t] && !usados.has(t));
    const tipo = libres[Math.floor(Math.random() * libres.length)], niv = C.retos[m.mj][tipo];
    const i = clamp(Math.floor(m.rango * .6) + Math.floor(Math.random() * 2), 0, niv.length - 1);
    return { tipo, n: niv[i] };
  }
  const numero = v => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; }; // lectura saneada (sin NaN)
  const guardarMeta = m => { const { mj, ...datos } = m; almacen.set(CLAVE[mj].meta, JSON.stringify(datos)); };
  const textoReto = r => RETOS[r.tipo].txt(r.n);
  let META = null; // se lee tras definir el almacén

  function nuevaPartida() {
    limpiarEntrada(); elegirMundo(); resize();
    Object.assign(S, { modo: 'juego', t: 0, puntos: 0, pila: 0, golpes: 0, entregados: 0, entregas: 0, motivo: '',
      engranajes: [], vapores: [], chispas: [], parts: [], textos: [], tutorial: 3, sigEngr: 0, sigVapor: 0, sigChispa: MJ().chispasEmpiezan, vaporOn: false, temblor: 0, destello: 0,
      m: { ...modsVacios(), ...(C.personajes[S.pj]?.mejoras || {}) }, ratas: [], sigRata: MJ().ratasEmpiezan, racha: 0, nivel: 0, pendiente: false, banner: null,
      record: numero(almacen.get(CLAVE[S.mj].record)), batido: false, tPila: 0, ultima: null, ultimaLlamada: false, prorroga: null, enMano: 0, burbuja: 0,
      multRango: 1 + Math.min(META.rango, C.rango.maximo) * C.rango.bonoPorNivel,
      st: { pilaMax: 0, pelos: 0, rachaMax: 0, t: 0, puntos: 0, mejoras: 0, rescatados: 0, esquivas: 0, impulsos: 0, cebos: 0, aturdidos: 0 } });
    META.retos.forEach(r => { r.hecho = false; });
    Object.assign(S.k, { x: W / 2, y: lerp(L.area.y0, L.area.y1, .5), dir: 1, paso: 0, inv: 0, incl: 0, vx: 0, vy: 0, imp: 0, recarga: 0, ix: 0, iy: 0, aturdido: 0, prot: 0 });
    S.k.rumbo = { x: 1, y: 0 };
    // Primer engranaje a la vista, hacia el lado contrario del taller.
    ponerEngranaje(L.vertical ? { x: W / 2 + 120, y: S.k.y - 90 } : { x: S.k.x + 170, y: S.k.y - 40 });
  }
  // Las piezas caídas conservan el inicio de su viaje. Dejarlas a los pies del taller
  // y volver a recogerlas no puede renovar el multiplicador de rapidez.
  function ponerEngranaje(p, v, esCebo = false, inicio = v ? S.tPila : null) {
    S.engranajes.push({ cebo: esCebo, inicio, x: clamp(p.x, L.area.x0 + 20, L.area.x1 - 20), y: clamp(p.y, L.area.y0 + 20, L.area.y1 - 20),
      vx: v?.x || 0, vy: v?.y || 0, rot: rnd() * TAU, giro: (rnd() - .5) * 1.4, quieto: v ? .45 : 0, nace: 0 });
  }
  // Los botones son de tamaño fijo en píxeles. Reservar su espacio una vez al
  // entrar o girar evita tanto las piezas ocultas como medir el DOM en cada paso.
  let zonasBotones = [];
  function medirBotones() {
    zonasBotones = [...document.querySelectorAll('#impulso, #soltar, #cebo')].map(b => b.getBoundingClientRect())
      .filter(b => b.width).map(b => ({
        x: (b.left + b.width / 2 - offX) / esc, y: (b.top + b.height / 2 - offY) / esc,
        radio: b.width / (2 * esc) + 24
      }));
  }
  function sitioLibre(lejos) {
    for (let n = 0; n < 40; n++) {
      const p = { x: lerp(L.area.x0 + 40, L.area.x1 - 40, rnd()), y: lerp(L.area.y0 + 30, L.area.y1 - 30, rnd()) };
      if (zonasBotones.some(b => dist(p, b) < b.radio)) continue;
      if (dist(p, L.taller) < 150 || dist(p, L.ayudante) < 90) continue;
      if (dist(p, S.k) < (lejos || C.engranajes.distanciaMinimaAKinzo)) continue;
      if (S.engranajes.some(g => dist(p, g) < 70)) continue;
      if (S.vapores.some(v => dist(p, v.p) < C.vapor.radio + 20)) continue;
      return p;
    }
    return { x: W / 2, y: lerp(L.area.y0, L.area.y1, .3) };
  }

  // ---------- entrada ----------
  const teclas = new Set();
  const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0, tToque: -9, xToque: 0, yToque: 0 };
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'w', 'a', 's', 'd'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    teclas.add(k);
    if (k === ' ' && S.modo === 'juego') soltar();
    if ((k === 'shift' || k === 'j') && S.modo === 'juego') impulso();
    if (k === 'c' && S.modo === 'juego') cebo();
    if ((k === 'p' || k === 'escape') && (S.modo === 'juego' || S.modo === 'pausa')) alternarPausa();
    if (k === 'enter' && S.modo === 'titulo') empezar();
    if (S.modo === 'mejora' && ['1', '2', '3'].includes(k)) elegirMejora(Number(k) - 1);
    // «Una más»: en la pantalla de fin, Enter o Espacio reinician al instante.
    if ((k === 'enter' || k === ' ') && S.modo === 'fin' && !$('#fin').hidden) empezar();
  });
  addEventListener('keyup', e => teclas.delete(e.key.toLowerCase()));
  function limpiarEntrada() {
    teclas.clear(); joy.id = null; joy.dx = joy.dy = 0; joy.tToque = -9;
  }
  addEventListener('blur', limpiarEntrada);
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' && !document.body.classList.contains('tactil')) { document.body.classList.add('tactil'); medirBotones(); }
    if (S.modo !== 'juego' || joy.id !== null) return;
    joy.id = e.pointerId; joy.ox = joy.x = e.clientX; joy.oy = joy.y = e.clientY;
    joy.dx = joy.dy = 0; joy.arrastre = false; joy.inicio = performance.now() / 1000;
    cv.setPointerCapture?.(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerId !== joy.id) return;
    joy.x = e.clientX; joy.y = e.clientY;
    const dx = joy.x - joy.ox, dy = joy.y - joy.oy, m = Math.hypot(dx, dy), R = 56;
    if (m >= C.impulso.toleranciaToque) joy.arrastre = true;
    if (m > R) { joy.ox = joy.x - dx / m * R; joy.oy = joy.y - dy / m * R; } // la base sigue al dedo (joystick flotante)
    const mm = Math.min(m, R);
    joy.dx = m ? dx / m * mm / R : 0; joy.dy = m ? dy / m * mm / R : 0;
  });
  // Solo dos toques completos. Recolocar el pulgar o apoyar otro dedo no consume acciones.
  function finJoy(e) {
    if (e.pointerId !== joy.id) return;
    joy.id = null; joy.dx = joy.dy = 0;
    const ahora = performance.now() / 1000, I = C.impulso;
    if (e.type !== 'pointerup' || joy.arrastre || ahora - joy.inicio > I.dobleToque) { joy.tToque = -9; return; }
    if (ahora - joy.tToque < I.dobleToque && Math.hypot(e.clientX - joy.xToque, e.clientY - joy.yToque) < I.dobleToqueDistancia) {
      impulso(); joy.tToque = -9;
    } else { joy.tToque = ahora; joy.xToque = e.clientX; joy.yToque = e.clientY; }
  }
  cv.addEventListener('pointerup', finJoy); cv.addEventListener('pointercancel', finJoy);
  cv.addEventListener('lostpointercapture', finJoy);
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
    rata: () => { for (let i = 0; i < 3; i++) tono(2200 - i * 300, .05, 'square', .08, 1600, i * .06); },
    impulso: () => { ruido(.18, 'bandpass', 1800, .16); tono(520, .12, 'triangle', .12, 980); },
    llamada: () => { tono(988, .14, 'square', .1); tono(988, .14, 'square', .1, null, .2); tono(1318, .25, 'square', .1, null, .4); }
  };
  // Modo elegido (se recuerda) y su meta (retos y rango).
  { const g = almacen.get('kinzo-modo'); S.mj = C.modos[g] ? g : C.modoInicial; }
  const METAS = Object.fromEntries(Object.keys(C.modos).map(mj => [mj, leerMeta(mj)]));
  Object.values(METAS).forEach(guardarMeta);
  META = METAS[S.mj];

  // ---------- reglas ----------
  // El impulso libra del peligro: cuenta como esquiva (una vez por peligro y por impulso).
  function esquiva(origen) {
    const k = S.k; if (k.prot <= 0 || k.inv > 0 || !k.libres || k.libres.has(origen)) return;
    // Durante el desplazamiento se gana recarga una sola vez. La cola de protección
    // también salva la pila, pero no concede la rebaja.
    const premio = k.imp > 0 && !k.libres.size ? Math.min(k.recarga, C.impulso.rebajaEsquiva) : 0;
    k.recarga -= premio;
    k.libres.add(origen); S.st.esquivas++;
    texto(k.x, k.y - 100, '¡Esquiva!', '#9ff3e4', premio ? 'Recarga −' + String(premio).replace('.', ',') + ' s' : '');
    SFX.pelos();
  }
  function golpe(origen) {
    if (S.k.prot > 0) return esquiva(origen);
    if (protegido()) return;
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
    if (S.golpes >= golpesMax()) {
      if (C.golpes.terminaPartida) return terminar('golpes');
      // Castigo suavizado (v5): aturdido un momento, se cae toda la pila, recupera las tuercas y queda protegido.
      const G = C.golpes; S.st.aturdidos++;
      for (let i = 0; i < S.pila; i++) { const a = rnd() * TAU, v = 120 + rnd() * 120; ponerEngranaje({ x: S.k.x, y: S.k.y - 30 }, { x: Math.cos(a) * v, y: Math.sin(a) * v }); }
      S.pila = 0; S.golpes = 0; S.k.aturdido = G.aturdido; S.k.inv = G.aturdido + G.invulnerableTrasAturdir;
      S.banner = { s: '¡Aturdido!', sub: 'Recoge la pila: tienes las tuercas de nuevo', t: 0 }; vibrar([60, 40, 120]);
    }
  }
  // El último rumbo conserva también el eje vertical al levantar el pulgar.
  function impulso() {
    const k = S.k, I = C.impulso;
    if (S.modo !== 'juego' || k.recarga > 0 || k.aturdido > 0) return false;
    const d = direccion();
    if (d.x || d.y) k.rumbo = d;
    const m = Math.hypot(k.rumbo.x, k.rumbo.y); k.ix = k.rumbo.x / m; k.iy = k.rumbo.y / m;
    k.imp = I.duracion; k.prot = I.invulnerable; k.recarga = I.recarga; k.libres = new Set(); S.st.impulsos++;
    SFX.impulso(); vibrar(12);
    for (let i = 0; i < 10; i++) S.parts.push({ x: k.x + (rnd() - .5) * 20, y: k.y - 4, vx: -k.ix * (60 + rnd() * 80), vy: -k.iy * 60 - rnd() * 40, vida: .45, t: 0, tipo: 'vapor', r: 5 + rnd() * 5 });
    return true;
  }
  // Cebo: suelta solo unos pocos engranajes detrás de ti; las ratas cercanas van a por ellos.
  const puedeSoltar = () => S.modo === 'juego' && S.pila > 0 && !S.prorroga && !S.k.aturdido;
  function cebo() {
    const k = S.k;
    if (!puedeSoltar()) return false;
    const n = Math.min(C.cebo.engranajes, S.pila);
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(-k.rumbo.y, -k.rumbo.x) + (rnd() - .5) * 1.2, v = C.cebo.lanzamiento * (.85 + rnd() * .3);
      ponerEngranaje({ x: k.x, y: k.y - 20 }, { x: Math.cos(a) * v, y: Math.sin(a) * v }, true);
    }
    S.pila -= n; S.st.cebos++; if (!S.pila) S.tPila = 0;
    texto(k.x, k.y - 90, 'Cebo', '#ffd08a'); SFX.soltar();
    return true;
  }
  function soltar() {
    if (!puedeSoltar()) return;
    for (let i = 0; i < S.pila; i++) { const a = rnd() * TAU, v = 90 + rnd() * 90; ponerEngranaje({ x: S.k.x, y: S.k.y - 20 }, { x: Math.cos(a) * v, y: Math.sin(a) * v }); }
    S.pila = 0; SFX.soltar();
  }
  // Valor de una entrega (v5): crece con la pila pero no al cuadrado, y premia entregar pronto.
  const rapidez = seg => Math.round((1 + C.puntos.bonoRapida * clamp(1 - seg / C.puntos.ventanaRapida, 0, 1)) * 10) / 10;
  const valorBase = n => C.puntos.porEngranaje * n * (1 + C.puntos.bonoPila * (n - 1));
  const valorEntrega = (n, seg, mr = multRacha()) => Math.round(valorBase(n) * rapidez(seg) * mr * S.multRango);
  // Ambas cifras usan la misma edad y multiplicadores. Son valores ahora, no puntos ya ganados.
  function prevision() {
    if (!S.pila) return null;
    const edad = S.t - S.tPila;
    return {
      ahora: valorEntrega(S.pila, edad),
      siguiente: S.pila < pilaMax() && !S.prorroga ? valorEntrega(S.pila + 1, edad) : null,
      bono: clamp(1 - edad / C.puntos.ventanaRapida, 0, 1)
    };
  }
  function entregar() {
    const n = S.pila, mr = multRacha(), rp = rapidez(S.t - S.tPila), pts = valorEntrega(n, S.t - S.tPila, mr);
    S.ultima = { n, seg: S.t - S.tPila, mr, rp, pts };
    S.puntos += pts; S.entregados += n; S.entregas++; S.golpes = 0; S.pila = 0;
    S.racha++; S.st.rachaMax = Math.max(S.st.rachaMax, S.racha); S.st.pilaMax = Math.max(S.st.pilaMax, n);
    S.destello = 1; SFX.entregar(n); vibrar(n >= 5 ? [20, 40, 30] : 18);
    const extra = [n > 1 ? `pila de ${n}` : '', rp > 1 ? `rápida ×${rp}` : '', mr > 1 ? `racha ×${mr}` : ''].filter(Boolean).join(' · ');
    texto(L.taller.x, L.taller.y - 110, `+${pts}`, '#ffd08a', extra);
    if (!S.batido && S.record > 0 && S.puntos > S.record) { S.batido = true; S.banner = { s: '¡NUEVO RÉCORD!', t: 0 }; SFX.record(); vibrar([40, 60, 40, 60, 80]); }
    const umb = MJ().umbrales;
    if (!S.prorroga && S.nivel < umb.length && S.puntos >= umb[S.nivel]) S.pendiente = true;
    for (let i = 0; i < 14 + n * 4; i++) { const a = rnd() * TAU, v = 80 + rnd() * 220; S.parts.push({ x: L.taller.x, y: L.taller.y - 74, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, vida: .6 + rnd() * .5, t: 0, tipo: i % 3 ? 'brasa' : 'verdin' }); }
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
    S.modo = 'mejora'; limpiarEntrada(); SFX.nivel(); vibrar(30);
    const cont = $('#cartas'); cont.textContent = '';
    ofertas.forEach((k, i) => {
      const M = MEJORAS[k], b = document.createElement('button'); b.type = 'button'; b.className = 'carta';
      const tit = document.createElement('strong'); tit.textContent = M.nombre;
      const d = document.createElement('span'); d.textContent = M.desc(S.m[k] + 1);
      const niv = document.createElement('em'); niv.textContent = `${'●'.repeat(S.m[k] + 1)}${'○'.repeat(M.max - S.m[k] - 1)}`;
      const tecla = document.createElement('kbd'); tecla.textContent = i + 1;
      b.append(tecla, tit, d, niv); b.addEventListener('click', () => elegirMejora(i)); cont.append(b);
    });
    $('#nivelTxt').textContent = `Nivel de taller ${S.nivel}`;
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
  const textoRango = () => { const r = Math.min(META.rango, C.rango.maximo); return `Rango de mecánico ${META.rango} · puntos ×${(1 + r * C.rango.bonoPorNivel).toFixed(1)}`; };
  function terminar(motivo) {
    if (S.modo !== 'juego') return;
    S.modo = 'fin'; S.motivo = motivo; contar('partida_terminada'); limpiarEntrada();
    comprobarRetos();
    const prev = S.record, nuevo = S.puntos > prev;
    if (nuevo) almacen.set(CLAVE[S.mj].record, String(S.puntos));
    SFX.fin(motivo === 'tiempo'); vibrar(motivo === 'tiempo' ? [30, 50, 30] : 120);
    $('#t3').textContent = { tiempo: S.mj === 'rapido' ? '¡Tiempo!' : '¡Jornada completa!', golpes: 'Demasiado vapor' }[motivo];
    $('#motivo').textContent = { tiempo: S.enMano ? `El taller cierra. La pila en mano cuenta poco: +${S.enMano}.` : 'El Taller de Pikra cierra por hoy.', golpes: `${golpesMax()} golpes seguidos sin entregar.` }[motivo];
    $('#puntosFin').textContent = S.puntos;
    $('#modoFin').textContent = `${C.personajes[S.pj].nombre} · Partida ${MJ().nombre.toLowerCase()} (${MJ().etiqueta})`;
    $('#datosFin').textContent = S.entregas ? `${S.entregados} engranajes en ${S.entregas} ${S.entregas === 1 ? 'viaje' : 'viajes'} · pila máxima ${S.st.pilaMax}` : 'Ninguna entrega esta vez';
    S.resumen = { puntos: S.puntos, record: Math.max(prev, S.puntos), nuevo, pj: C.personajes[S.pj].nombre, modo: MJ().nombre, etiqueta: MJ().etiqueta, pilaMax: S.st.pilaMax };
    $('#compartidoFin').textContent = '';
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

  // Mantiene el rumbo hasta cruzar el borde. Apuntar a un punto dentro del
  // margen de borrado dejaba ratas oscilando fuera de la vista, ocupando una plaza.
  function huir(ra, cantidad = 0, inicio = null) {
    ra.modo = 'huye'; ra.lleva = cantidad; ra.inicio = inicio;
    ra.vx = (ra.x < W / 2 ? -1 : 1) * C.ratas.velocidadHuye; ra.vy = 0;
    ra.robo = cantidad ? { x: S.k.x, y: S.k.y } : null;
  }

  // ---------- simulación ----------
  function paso(dt) {
    S.t += dt;
    const k = S.k, tr = tercio();
    // Movimiento: más pila = más lento. Durante el impulso, velocidad fija en su dirección; aturdido, quieto.
    const d = k.aturdido > 0 ? { x: 0, y: 0 } : direccion(), v = velK(), I = C.impulso;
    if (d.x || d.y) k.rumbo = d;
    if (k.imp > 0) {
      const vi = I.velocidad * Math.max(I.velocidadMinimaCargado, v / C.kinzo.velocidad);
      k.vx = k.ix * vi; k.vy = k.iy * vi;
      if (Math.random() < dt * 30) S.parts.push({ x: k.x, y: k.y - 6, vx: 0, vy: -20, vida: .35, t: 0, tipo: 'vapor', r: 6 + rnd() * 4 });
    } else { k.vx = lerp(k.vx, d.x * v, Math.min(1, dt * 14)); k.vy = lerp(k.vy, d.y * v, Math.min(1, dt * 14)); }
    k.imp = Math.max(0, k.imp - dt); k.prot = Math.max(0, k.prot - dt); k.recarga = Math.max(0, k.recarga - dt); k.aturdido = Math.max(0, k.aturdido - dt);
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
        S.engranajes.splice(i, 1);
        S.tPila = Math.min(S.pila ? S.tPila : S.t, g.inicio ?? S.t);
        S.pila++; SFX.coger();
        for (let j = 0; j < 6; j++) S.parts.push({ x: g.x, y: g.y, vx: (rnd() - .5) * 120, vy: -60 - rnd() * 80, vida: .4, t: 0, tipo: 'cobre' });
      }
    }
    // Aparición: tres primeros de uno en uno y cada vez más lejos; luego un goteo según el tercio.
    if (S.tutorial > 0 && !S.prorroga) {
      // Si una rata se lleva una pieza, el tutorial no debe exigir entregarla para avanzar.
      if (!S.engranajes.length) {
        S.tutorial--;
        if (S.tutorial > 0) ponerEngranaje(sitioLibre(260 + (3 - S.tutorial) * 90));
      }
    } else if (!S.prorroga && S.t >= S.sigEngr && S.engranajes.length < C.engranajes.enSueloMaximo[tr]) {
      ponerEngranaje(sitioLibre()); S.sigEngr = S.t + C.engranajes.cadaAparicion;
    }
    // Entrega en el banco del Taller de Pikra.
    if (S.pila > 0 && dist(k, L.taller) < radioEntrega() + r) entregar();
    S.destello = Math.max(0, S.destello - dt * 1.1);
    // Vapor.
    if (!S.vaporOn && (S.entregados + S.pila >= C.vapor.primeroTrasEntregados || S.t >= MJ().vaporComoTarde)) { S.vaporOn = true; S.sigVapor = S.t + .6; S.primerVapor = true; }
    if (S.vaporOn && !S.prorroga && S.t >= S.sigVapor) {
      const libres = L.rejillas.filter(p => !S.vapores.some(v => v.p === p) && dist(p, L.taller) > 90 && dist(p, L.ayudante) > 70);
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
      if (v.fase === 'aviso' && Math.random() < dt * 24) S.parts.push({ x: v.p.x + (Math.random() - .5) * 30, y: v.p.y, vx: (Math.random() - .5) * 20, vy: -40 - Math.random() * 40, vida: .5, t: 0, tipo: 'vapor', r: 4 + Math.random() * 5 });
      if (v.fase === 'chorro') {
        if (rnd() < dt * 40) S.parts.push({ x: v.p.x + (rnd() - .5) * 40, y: v.p.y, vx: (rnd() - .5) * 40, vy: -120 - rnd() * 120, vida: .9, t: 0, tipo: 'vapor', r: 10 + rnd() * 14 });
        const dv = Math.hypot(k.x - v.p.x, (k.y - 10 - v.p.y) * 1.2) - radioVapor();
        if (dv < 0) { if (!protegido()) v.toco = true; golpe(v.p); }
        v.roce = Math.min(v.roce ?? 1e9, dv);
        if (v.t >= C.vapor.duracion) {
          // «¡Por los pelos!»: el chorro te rozó sin tocarte.
          if (!v.toco && v.roce >= 0 && v.roce < C.porLosPelos.margen && !protegido()) {
            const pts = Math.round(C.porLosPelos.puntos * S.multRango); S.puntos += pts; S.st.pelos++;
            texto(k.x, k.y - 96, '¡Por los pelos!', '#9ff3e4', `+${pts}`); SFX.pelos(); vibrar(15);
          }
          S.vapores.splice(i, 1);
        }
      }
    }
    // Chispas que cruzan en línea recta.
    if (!S.prorroga && S.t >= MJ().chispasEmpiezan && S.t >= S.sigChispa) {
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
    if (!S.prorroga && S.t >= S.sigRata && S.ratas.length < R.maximas[tr]) {
      const a = L.area, y = lerp(a.y0 + 40, a.y1 - 40, rnd());
      let izq = rnd() < .5;
      if (Math.hypot((izq ? a.x0 - 10 : a.x1 + 10) - k.x, y - k.y) < R.vision / 2) izq = !izq;
      S.ratas.push({ x: izq ? a.x0 - 10 : a.x1 + 10, y, vx: 0, vy: 0, dir: izq ? 1 : -1, modo: 'vaga', meta: sitioLibre(60), lleva: 0, paso: 0, t: 0 });
      S.sigRata = S.t + MJ().ratasCada * (.8 + rnd() * .4);
    }
    for (let i = S.ratas.length - 1; i >= 0; i--) {
      const ra = S.ratas[i]; ra.t += dt;
      const dK = dist(ra, k);
      // Un cebo cercano manda: la rata va a por él antes que a por Kinzo.
      let ceboCerca = null;
      if (ra.modo !== 'huye') for (const g of S.engranajes) if (g.cebo && dist(g, ra) < C.cebo.alcance && (!ceboCerca || dist(g, ra) < dist(ceboCerca, ra))) ceboCerca = g;
      if (ra.modo !== 'huye') {
        const persigue = S.pila >= R.persigueDesde && dK < R.vision && !protegido();
        ra.modo = ceboCerca ? 'cebo' : persigue ? 'persigue' : 'vaga';
        if (ceboCerca && dist(ra, ceboCerca) < R.radio + 12) {
          S.engranajes.splice(S.engranajes.indexOf(ceboCerca), 1);
          huir(ra, 1, ceboCerca.inicio); SFX.rata();
        } else {
          if (ra.modo === 'vaga' && (dist(ra, ra.meta) < 20 || ra.t > 6)) { ra.meta = sitioLibre(60); ra.t = 0; }
          const obj = ceboCerca || (persigue ? k : ra.meta);
          const vel = ceboCerca ? C.cebo.velocidadRata : persigue ? R.velocidadPersigue : R.velocidad;
          const ang = Math.atan2(obj.y - ra.y, obj.x - ra.x);
          ra.vx = lerp(ra.vx, Math.cos(ang) * vel, Math.min(1, dt * 6)); ra.vy = lerp(ra.vy, Math.sin(ang) * vel, Math.min(1, dt * 6));
        }
      }
      ra.x += ra.vx * dt; ra.y += ra.vy * dt; ra.paso += dt * 18;
      if (Math.abs(ra.vx) > 10) ra.dir = Math.sign(ra.vx);
      if (ra.modo !== 'huye') {
        ra.y = clamp(ra.y, L.area.y0 + 10, L.area.y1 - 6);
        const df = dist(ra, L.taller);
        if (df < R.distanciaTaller) { const a2 = Math.atan2(ra.y - L.taller.y, ra.x - L.taller.x); ra.x = L.taller.x + Math.cos(a2) * R.distanciaTaller; ra.y = L.taller.y + Math.sin(a2) * R.distanciaTaller; }
      }
      const alcance = R.radio + radioK(), toca = Math.hypot(ra.x - k.x, ra.y - (k.y - 6)) < alcance;
      // El contacto del robo no es una captura. Hay que volver a tocarla o seguirla
      // al menos una distancia de contacto si se corre pegado a ella.
      if (ra.robo && (!toca || dist(k, ra.robo) >= alcance)) ra.robo = null;
      const amenaza = toca && ra.modo !== 'huye' && ra.modo !== 'cebo' && S.pila > 0;
      if (amenaza && k.prot > 0) esquiva(ra);
      else if (amenaza && !protegido()) {
        // Roba: se lleva engranajes y sale corriendo hacia el borde más cercano.
        const n = Math.min(R.roba, S.pila); S.pila -= n; huir(ra, n, S.tPila); k.inv = .6;
        texto(k.x, k.y - 90, `¡Rata! −${n}`, '#ff8f7a'); SFX.rata(); vibrar(40);
      } else if (toca && ra.modo === 'huye' && ra.lleva > 0 && !ra.robo) {
        // La alcanzas: suelta el botín (se puede recoger).
        for (let j = 0; j < ra.lleva; j++) { const a3 = rnd() * TAU, v3 = 90 + rnd() * 90; ponerEngranaje({ x: ra.x, y: ra.y }, { x: Math.cos(a3) * v3, y: Math.sin(a3) * v3 }, false, ra.inicio); }
        S.st.rescatados += ra.lleva; texto(ra.x, ra.y - 40, '¡Recuperados!', '#9ff3e4', `+${ra.lleva}`); SFX.pelos(); vibrar(20);
        ra.lleva = 0;
      }
      if (ra.x < -100 || ra.x > W + 100) {
        if (ra.lleva) texto(clamp(ra.x, 80, W - 80), ra.y - 30, 'Se escapó', '#c9a98a', `−${ra.lleva}`);
        S.ratas.splice(i, 1);
      }
    }
    // Partículas y textos.
    for (let i = S.parts.length - 1; i >= 0; i--) { const p = S.parts[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.tipo === 'brasa' || p.tipo === 'cobre') p.vy += 420 * dt; else if (p.tipo === 'verdin') p.vy += 300 * dt; else { p.vx *= .97; p.r += dt * 18; } if (p.t > p.vida) S.parts.splice(i, 1); }
    for (let i = S.textos.length - 1; i >= 0; i--) { const t = S.textos[i]; t.t += dt; t.y -= dt * 40; if (t.t > 1.2) S.textos.splice(i, 1); }
    S.temblor = Math.max(0, S.temblor - dt);
    if (S.banner) { S.banner.t += dt; if (S.banner.t > 2.2) S.banner = null; }
    comprobarRetos();
    // Última llamada (v5): aviso de Pikra en los últimos segundos y prórroga sin peligros si llevas pila.
    const U = C.ultimaLlamada, quedan = duracion() - S.t;
    if (!S.ultimaLlamada && quedan <= U.aviso && quedan > 0) {
      S.ultimaLlamada = true; S.burbuja = 1; S.banner = { s: '¡Última llamada!', sub: 'Pikra cierra el taller: entrega lo que lleves', t: 0 }; SFX.llamada(); vibrar([30, 60, 30]);
    }
    if (S.prorroga) {
      S.prorroga.t += dt;
      if (!S.pila) { terminar('tiempo'); return; }
      if (S.prorroga.t >= U.prorroga) {
        S.enMano = Math.round(S.pila * U.pilaEnManoPorEngranaje * S.multRango); S.puntos += S.enMano; S.pila = 0;
        terminar('tiempo'); return;
      }
    } else if (quedan <= 0) {
      if (S.pila > 0 && U.prorroga > 0) {
        S.prorroga = { t: 0 }; S.vapores = []; S.chispas = []; S.pendiente = false;
        for (const ra of S.ratas) if (ra.modo !== 'huye') huir(ra);
        S.banner = { s: '¡Prórroga!', sub: `${U.prorroga} s para entregar la pila`, t: 0 }; SFX.llamada();
      } else { terminar('tiempo'); return; }
    }
    if (S.pendiente && S.modo === 'juego') abrirMejoras();
  }

  // ---------- dibujo dinámico ----------
  function dibujar(ahora) {
    prepGear();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d0805'; ctx.fillRect(0, 0, cv.width, cv.height);
    const sh = S.temblor > 0 ? (Math.random() - .5) * 10 * S.temblor : 0;
    ctx.setTransform(dpr * esc, 0, 0, dpr * esc, dpr * (offX + sh * esc), dpr * offY);
    if (fondo) ctx.drawImage(fondo, 0, 0, W, H);
    const fl = .85 + Math.sin(ahora / 130) * .05 + Math.sin(ahora / 47) * .03;
    // Zona de entrega del taller: aro discontinuo cuando llevas engranajes.
    if (S.modo === 'juego' && S.pila > 0) { const re = radioEntrega() + 6; ctx.strokeStyle = `rgba(63,224,200,${.35 + .25 * Math.sin(ahora / 160)})`; ctx.setLineDash([8, 10]); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(L.taller.x, L.taller.y + 4, re, re * .6, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    // Vapor: aviso (silbido, rejilla que brilla y círculo que se cierra) y chorro.
    for (const v of S.vapores) {
      const R = radioVapor();
      if (v.fase === 'aviso') {
        const k = v.t / v.aviso;
        ctx.save(); ctx.translate(v.p.x, v.p.y + 10); ctx.scale(1, 1 / 1.2);
        ctx.strokeStyle = `rgba(255,133,66,${.7 + .3 * k})`; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -ahora / 30;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = `rgba(255,110,50,${.08 + .18 * k})`; ctx.beginPath(); ctx.arc(0, 0, R * k, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ffdb91'; ctx.lineWidth = 5; ctx.beginPath();
        ctx.arc(0, 0, R - 5, -Math.PI / 2, TAU * k - Math.PI / 2); ctx.stroke();
        ctx.restore();
      } else {
        const k = v.t / C.vapor.duracion, a = Math.sin(Math.min(1, k) * Math.PI);
        ctx.save(); ctx.translate(v.p.x, v.p.y + 10); ctx.scale(1, 1 / 1.2);
        const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, R); gr.addColorStop(0, `rgba(240,235,225,${.55 * a})`); gr.addColorStop(1, 'rgba(240,235,225,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#ff7845'; ctx.stroke(); ctx.restore();
      }
    }
    // Engranajes del suelo (ordenados con Kinzo por profundidad).
    const cosas = S.engranajes.map(g => ({ y: g.y, f: () => engranajeSuelo(g, ahora) }));
    cosas.push({ y: S.k.y, f: () => kinzo(S.k, ahora) });
    cosas.push({ y: L.taller.y, f: () => taller(L.taller.x, L.taller.y, ahora, fl) });
    cosas.push({ y: L.ayudante.y, f: () => ayudante(ahora) });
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
      if (p.tipo === 'verdin') { ctx.fillStyle = `rgba(80,230,205,${k})`; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); }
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
    // Indicador sin texto para el primer minuto: flecha sobre el engranaje o el taller.
    // En la última llamada y la prórroga, flecha al taller siempre que lleves engranajes, y una guía desde Kinzo.
    const final = S.modo === 'juego' && S.pila > 0 && (S.ultimaLlamada || S.prorroga);
    if (S.modo === 'juego' && (S.entregas < 2 || final)) {
      const obj = S.pila > 0 ? { x: L.taller.x, y: L.taller.y - 100 } : S.engranajes[0] ? { x: S.engranajes[0].x, y: S.engranajes[0].y - 53 } : null;
      if (obj) flecha(obj.x, obj.y + Math.sin(ahora / 180) * 6);
    }
    if (final || (S.pila && !S.entregas && S.modo === 'juego')) guia(S.k, L.taller, ahora);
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
  // Banco del Taller de Pikra: mesa de madera, tolva de cobre con verdín, rótulo y engranaje que gira más rápido al entregar.
  function taller(x, y, ahora, fl) {
    const d = S.destello;
    halo(ctx, x, y - 30, 110 + d * 60, `rgba(63,224,200,${(.12 + d * .35) * fl})`);
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(x, y + 10, 64, 16, 0, 0, TAU); ctx.fill();
    // Patas, tablero y travesaño.
    ctx.fillStyle = '#2e1b0e'; ctx.fillRect(x - 50, y - 26, 8, 36); ctx.fillRect(x + 42, y - 26, 8, 36);
    ctx.fillStyle = '#6b4325'; redondo(ctx, x - 58, y - 34, 116, 14, 4); ctx.fill();
    ctx.fillStyle = '#8a5a32'; ctx.fillRect(x - 56, y - 34, 112, 4);
    ctx.fillStyle = '#3a2414'; ctx.fillRect(x - 46, y - 4, 92, 5);
    // Herramientas sobre la mesa: llave inglesa y tornillos.
    ctx.save(); ctx.translate(x - 40, y - 37); ctx.rotate(-.2); ctx.fillStyle = '#9aa3a0'; ctx.fillRect(0, -2, 18, 3.5); ctx.beginPath(); ctx.arc(19, -.3, 3.6, 0, TAU); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#c8a060'; for (const tx of [22, 28, 33]) { ctx.beginPath(); ctx.arc(x + tx, y - 36, 1.8, 0, TAU); ctx.fill(); }
    // Tolva de cobre (aquí caen los engranajes).
    ctx.fillStyle = '#9a5428'; ctx.beginPath(); ctx.moveTo(x - 30, y - 74); ctx.lineTo(x + 30, y - 74); ctx.lineTo(x + 14, y - 36); ctx.lineTo(x - 14, y - 36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c8713c'; ctx.beginPath(); ctx.moveTo(x - 30, y - 74); ctx.lineTo(x - 4, y - 74); ctx.lineTo(x - 6, y - 36); ctx.lineTo(x - 14, y - 36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a2f14'; ctx.beginPath(); ctx.ellipse(x, y - 74, 30, 7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1a0f08'; ctx.beginPath(); ctx.ellipse(x, y - 74, 24, 4.5, 0, 0, TAU); ctx.fill();
    if (d > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,200,120,${d * .6})`; ctx.beginPath(); ctx.ellipse(x, y - 74, 24, 4.5, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    ctx.fillStyle = 'rgba(63,181,163,.6)'; ctx.fillRect(x + 8, y - 66, 10, 3); ctx.fillRect(x - 20, y - 56, 6, 3);
    // Engranaje lateral.
    ctx.save(); ctx.translate(x + 40, y - 52); ctx.rotate(ahora / (900 - d * 700));
    engranajeForma(ctx, 0, 0, 15, 8, '#3fb5a3', '#24170e'); ctx.restore();
    // Rótulo bajo el banco.
    ctx.save(); ctx.font = '700 13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText('Taller de Pikra').width + 34;
    ctx.fillStyle = '#2b190d'; redondo(ctx, x - tw / 2, y + 16, tw, 22, 5); ctx.fill(); ctx.strokeStyle = '#3fb5a3'; ctx.lineWidth = 1.5; ctx.stroke();
    engranajeForma(ctx, x - tw / 2 + 13, y + 27, 6.5, 8, '#3fb5a3', '#2b190d');
    ctx.fillStyle = '#f2d9b0'; ctx.fillText('Taller de Pikra', x + 8, y + 27); ctx.restore();
  }
  function engranajeSuelo(g, ahora) {
    const s = 44 * (g.quieto > 0 ? 1 : .9 + .1 * g.nace);
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(g.x, g.y + 9, s * .45, s * .16, 0, 0, TAU); ctx.fill();
    const by = g.y - 6 + (g.vx || g.vy ? 0 : Math.sin(ahora / 300 + g.rot) * 2);
    if (!g.quieto && !(g.vx || g.vy)) halo(ctx, g.x, by, 42, 'rgba(255,170,54,.36)');
    if (g.cebo) { ctx.strokeStyle = `rgba(255,208,138,${.4 + .3 * Math.sin(ahora / 150)})`; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.ellipse(g.x, g.y + 9, 20, 7, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    ctx.save(); ctx.translate(g.x, by); ctx.rotate(g.rot); ctx.globalAlpha = g.quieto > 0 ? .7 : 1;
    if (gearSprite) ctx.drawImage(gearSprite, -s / 2, -s / 2, s, s); else engranajeForma(ctx, 0, 0, s / 2, 8, '#b8693a', '#24170e');
    ctx.restore(); ctx.globalAlpha = 1;
  }
  // Guía de la última llamada: puntos que van de Kinzo al taller.
  function guia(de, a, ahora) {
    const dx = a.x - de.x, dy = a.y - 40 - (de.y - 30), d = Math.hypot(dx, dy); if (d < 90) return;
    const n = Math.min(12, Math.floor(d / 40)), fase = (ahora / 400) % 1;
    for (let i = 1; i < n; i++) {
      const k = (i + fase) / n, x = de.x + dx * k, y = de.y - 30 + dy * k;
      ctx.fillStyle = `rgba(63,224,200,${.25 + .5 * (1 - k)})`; ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill();
    }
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
    const caza = ra.modo === 'persigue' || ra.modo === 'cebo';
    if (caza) halo(ctx, 14, -12, 9, 'rgba(255,120,40,.7)');
    ctx.fillStyle = caza ? '#ffb347' : '#d8c8b0'; ctx.beginPath(); ctx.arc(14, -12 + b * .3, 1.8, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(210,190,170,.6)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(20, -9); ctx.lineTo(28, -12); ctx.moveTo(20, -8); ctx.lineTo(28, -6); ctx.stroke();
    ctx.restore();
    if (ra.modo === 'persigue' || ra.modo === 'cebo' || ra.lleva) {
      const texto = ra.lleva ? '+' + ra.lleva : ra.modo === 'cebo' ? '✓' : '!';
      const color = ra.lleva ? '#ffcd80' : ra.modo === 'cebo' ? '#83f1d8' : '#ff875e';
      ctx.save(); ctx.translate(ra.x, ra.y - (ra.lleva ? 60 : 38));
      ctx.fillStyle = '#261108'; ctx.strokeStyle = color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = color; ctx.font = '900 21px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(texto, 0, 1); ctx.restore();
    }
    if (ra.lleva) {
      for (let j = 0; j < ra.lleva; j++) {
        ctx.save(); ctx.translate(ra.x - ra.dir * 3, ra.y - 22 - j * 7); ctx.scale(1, .55); ctx.rotate(ahora / 300 + j);
        if (gearSprite) ctx.drawImage(gearSprite, -10, -10, 20, 20); else engranajeForma(ctx, 0, 0, 10, 8, '#b8693a', '#24170e');
        ctx.restore();
      }
    }
  }
  // Dibuja el fotograma i de una hoja con los pies en (0, 0) y el modelo midiendo «alto» unidades.
  function dibujarHoja(id, i, alto) {
    const H = C.hojas[id], s = alto / H.unidad;
    ctx.drawImage(HOJA[id], (i % H.cols) * H.fw, Math.floor(i / H.cols) * H.fh, H.fw, H.fh, -H.fw / 2 * s, -H.pie * s, H.fw * s, H.fh * s);
  }
  const fotogramaPaseo = (mueve, ph) => mueve ? Math.floor((((ph / TAU) % 1) + 1) % 1 * C.hojas.kinzoPaseo.n) : C.hojas.kinzoPaseo.quieto;
  // Personajes: Kinzo camina con 16 fotogramas de su modelo 3D; Pikra y Tic son una imagen de su modelo que se balancea.
  // Si una imagen no ha cargado, se usa su versión dibujada en código.
  function cuerpo(id, mueve, ph) {
    const P = C.personajes[id], im = SPRITE[id];
    if (P?.hoja && listo(HOJA[P.hoja])) {
      if (P.hoja === 'kinzoPaseo') return dibujarHoja('kinzoPaseo', fotogramaPaseo(mueve, ph), P.alto);
      ctx.save(); ctx.rotate(mueve ? Math.sin(ph) * .07 : 0); ctx.scale(1, mueve ? 1 - Math.abs(Math.cos(ph)) * .04 : 1);
      dibujarHoja(P.hoja, P.cuadro, P.alto); ctx.restore(); return;
    }
    if (!P?.sprite) return id === 'pikra' ? cuerpoPikra(mueve, ph) : cuerpoKinzo(mueve, ph);
    if (!listo(im)) return id === 'pikra' ? cuerpoPikra(mueve, ph) : engranajeForma(ctx, 0, -18, 18, 8, '#b8693a', '#24170e');
    const h = P.alto, w = h * im.naturalWidth / im.naturalHeight;
    ctx.save(); ctx.rotate(mueve ? Math.sin(ph) * .07 : 0); ctx.scale(1, mueve ? 1 - Math.abs(Math.cos(ph)) * .04 : 1);
    ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore();
  }
  // Kinzo dibujado en código: goblin verde, sombrero de seta roja con motas, chaqueta roja, pantalón oscuro, sandalias.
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
  // Respaldos dibujados en código (si no carga su imagen).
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
  // Quien atiende el banco: Pikra (gira hacia el jugador y saluda al recibir engranajes); si juegas con Pikra, Kinzo.
  function ayudante(ahora) {
    const p = L.ayudante, dx = S.k.x - p.x, dy = S.k.y - p.y, saluda = S.destello > .05;
    const salto = saluda ? Math.abs(Math.sin((1 - S.destello) * Math.PI * 3)) * 6 * S.destello : 0, resp = 1 + Math.sin(ahora / 700) * .012;
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, 20, 7, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(p.x, p.y - salto);
    if (S.pj === 'pikra') {
      if (listo(HOJA.kinzoPaseo)) { ctx.scale(dx < 0 ? -1 : 1, resp); dibujarHoja('kinzoPaseo', C.hojas.kinzoPaseo.quieto, C.personajes.kinzo.alto * 1.12); }
      else { ctx.scale(1.12, 1.12); cuerpoKinzo(false, 0); }
    } else if (listo(HOJA.pikra)) {
      // Ángulo hacia el jugador en pantalla → el giro horneado más cercano (de −50° a 50°).
      const H = C.hojas.pikra, ang = clamp(Math.atan2(dx, Math.max(40, Math.abs(dy) + 40)) * 180 / Math.PI, -50, 50);
      let i = 0; H.giros.forEach((g, j) => { if (Math.abs(g - ang) < Math.abs(H.giros[i] - ang)) i = j; });
      ctx.scale(1, resp); dibujarHoja('pikra', saluda ? i + H.giros.length : i, C.personajes.pikra.alto * 1.12);
    } else { ctx.scale(1.12, 1.12); cuerpoPikra(false, 0); }
    ctx.restore();
    // Bocadillo de la última llamada.
    if (S.modo === 'juego' && (S.ultimaLlamada || S.prorroga)) bocadillo(p.x, p.y - 92, S.prorroga ? '¡Corre, que cierro!' : '¡Última llamada!', ahora);
  }
  function bocadillo(x, y, txt, ahora) {
    ctx.save(); ctx.font = '900 16px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(txt).width + 24, h = 30, e = 1 + .05 * Math.sin(ahora / 120);
    x = clamp(x, L.area.x0 + w / 2, L.area.x1 - w / 2);
    ctx.translate(x, y); ctx.scale(e, e);
    ctx.fillStyle = '#fff3dc'; redondo(ctx, -w / 2, -h / 2, w, h, 10); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6, h / 2 - 1); ctx.lineTo(0, h / 2 + 9); ctx.lineTo(6, h / 2 - 1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c8713c'; ctx.lineWidth = 2; redondo(ctx, -w / 2, -h / 2, w, h, 10); ctx.stroke();
    ctx.fillStyle = '#7a2a0a'; ctx.fillText(txt, 0, 1); ctx.restore();
  }
  // El personaje del jugador, con su sombra, el parpadeo tras un golpe y la pila encima.
  function kinzo(k, ahora) {
    const r = radioK(), mueve = Math.hypot(k.vx, k.vy) > 20, ph = k.paso;
    const anda3d = mueve && C.personajes[S.pj]?.hoja === 'kinzoPaseo' && listo(HOJA.kinzoPaseo); // el paseo 3D ya sube y baja
    const bob = anda3d ? 0 : mueve ? Math.abs(Math.sin(ph)) * 3 : Math.sin(ahora / 500) * 1;
    ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.beginPath(); ctx.ellipse(k.x, k.y + 2, r, r * .38, 0, 0, TAU); ctx.fill();
    // Recarga del impulso: arco a los pies que se completa (verdín cuando está listo).
    if (S.modo === 'juego' || S.modo === 'pausa') {
      const lista = k.recarga <= 0, q = 1 - k.recarga / C.impulso.recarga, rr = r + 8;
      ctx.save(); ctx.translate(k.x, k.y + 2); ctx.scale(1, .38); ctx.lineWidth = lista ? 3.5 : 3; ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(20,10,4,.55)'; ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke();
      ctx.strokeStyle = lista ? `rgba(63,224,200,${.55 + .25 * Math.sin(ahora / 200)})` : 'rgba(255,190,110,.8)';
      ctx.beginPath(); ctx.arc(0, 0, rr, -Math.PI / 2, -Math.PI / 2 + TAU * q); ctx.stroke(); ctx.restore();
    }
    if (k.prot > 0) halo(ctx, k.x, k.y - 30, 60, 'rgba(160,240,230,.28)');
    if (k.inv > 0 && Math.floor(ahora / 80) % 2) ctx.globalAlpha = .45;
    ctx.save(); ctx.translate(k.x, k.y - bob); ctx.scale(k.dir * 1.15, 1.15); ctx.rotate(k.incl * .08 * k.dir);
    cuerpo(S.pj, mueve, ph);
    ctx.restore();
    // Aturdido: estrellitas girando sobre la cabeza.
    if (k.aturdido > 0) for (let i = 0; i < 4; i++) {
      const a = ahora / 220 + i * TAU / 4, hy = k.y - (C.personajes[S.pj]?.altura || 70) - 6;
      ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(k.x + Math.cos(a) * 20, hy + Math.sin(a) * 6, 3.5, 0, TAU); ctx.fill();
    }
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

  function hudCarga(cx, y, ancho, F) {
    const p = prevision();
    if (!p && (S.entregas || S.t > 7)) return;
    const w = Math.min(ancho, p ? 298 : 238), h = p ? 44 : 30;
    ctx.save(); ctx.translate(cx, y); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(23,13,7,.94)'; redondo(ctx, -w / 2, 0, w, h, 11); ctx.fill();
    ctx.strokeStyle = '#956037'; ctx.lineWidth = 1.3; ctx.stroke();
    if (p) {
      const celda = (x, titulo, valor, color) => {
        ctx.fillStyle = '#e2c29b'; ctx.font = '700 11px ' + F; ctx.fillText(titulo, x, 12, w * .3);
        ctx.fillStyle = color; ctx.font = '900 16px ' + F; ctx.fillText(valor, x, 29, w * .3);
      };
      celda(-w / 3, 'Pila', S.pila + ' / ' + pilaMax(), '#fff3dc');
      celda(0, 'Entrega', '+' + p.ahora, '#64efd4');
      if (p.siguiente !== null) celda(w / 3, 'Una más', '+' + p.siguiente, '#ffd08a');
      else celda(w / 3, S.prorroga ? '¡Corre!' : 'Pila llena', 'Al taller', '#ffd08a');
      ctx.fillStyle = '#ffae56'; ctx.fillRect(10 - w / 2, h - 3, (w - 20) * p.bono, 2);
    } else {
      ctx.fillStyle = '#ffe0a2'; ctx.font = '700 14px ' + F;
      ctx.fillText(document.body.classList.contains('tactil') ? 'Arrastra hasta el engranaje' : 'Usa las flechas o WASD', 0, 16, w - 14);
    }
    ctx.restore();
  }

  // HUD (en píxeles de pantalla, nítido en cualquier móvil): panel de puntos, récord y golpes a la izquierda,
  // reloj de la jornada arriba en el centro. Los botones de sonido y pausa (HTML) quedan a la derecha.
  function hud() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = Math.min(1.12, Math.max(.8, VW / 900)), top = Math.max(10, safeTop), izq = Math.max(10, safeLeft), F = '"Trebuchet MS", sans-serif';
    // Panel de puntos.
    const conRec = S.record > 0, pw = 150 * s, ph = (conRec ? 96 : 80) * s;
    ctx.fillStyle = 'rgba(22,12,6,.82)'; redondo(ctx, izq, top, pw, ph, 14 * s); ctx.fill();
    ctx.strokeStyle = 'rgba(200,113,60,.7)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = `700 ${Math.round(12 * s)}px ${F}`; ctx.fillStyle = '#c9ab86'; ctx.fillText('Puntos', izq + 14 * s, top + 19 * s);
    ctx.font = `900 ${Math.round(28 * s)}px ${F}`; ctx.fillStyle = '#ffd08a'; ctx.fillText(String(S.puntos), izq + 14 * s, top + 47 * s);
    // Récord siempre a la vista (o cuánto lo superas).
    if (conRec) {
      ctx.font = `700 ${Math.round(12 * s)}px ${F}`; ctx.fillStyle = S.batido ? '#3fe0c8' : '#b89a78';
      ctx.fillText(S.batido ? `récord superado +${S.puntos - S.record}` : `récord ${S.record}`, izq + 14 * s, top + 64 * s);
    }
    // Golpes que quedan (tuercas): se apagan con cada golpe sin entregar.
    const gm = golpesMax(), left = gm - S.golpes, ny = top + ph - 16 * s;
    for (let i = 0; i < gm; i++) {
      const x = izq + 22 * s + i * 22 * s, on = i < left, r = 7.5 * s;
      ctx.beginPath(); for (let j = 0; j < 6; j++) { const a = j / 6 * TAU; ctx.lineTo(x + Math.cos(a) * r, ny + Math.sin(a) * r); } ctx.closePath();
      ctx.fillStyle = on ? '#3fb5a3' : '#3a2a22'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, ny, 2.6 * s, 0, TAU); ctx.fillStyle = '#160c06'; ctx.fill();
    }
    // Racha: multiplicador por entregas seguidas sin golpe (el siguiente que cobrarás).
    const mr = multRacha();
    if (mr > 1) {
      ctx.font = `900 ${Math.round(18 * s)}px ${F}`; ctx.lineWidth = 4; ctx.strokeStyle = '#1a0a02'; ctx.textBaseline = 'top';
      ctx.fillStyle = mr >= 2 ? '#ffb347' : '#3fe0c8';
      const pulso = 1 + .06 * Math.sin(performance.now() / 120);
      ctx.save(); ctx.translate(izq + 4, top + ph + 8 * s); ctx.scale(pulso, pulso);
      ctx.strokeText(`Racha ×${mr}`, 0, 0); ctx.fillText(`Racha ×${mr}`, 0, 0); ctx.restore();
      ctx.textBaseline = 'alphabetic';
    }
    // Reloj de la jornada: barra que se vacía con el tiempo y la cifra dentro.
    const dur = duracion(), rest = Math.max(0, dur - S.t), seg = Math.ceil(rest);
    const compacto = offY + L.area.y0 * esc < top + 150;
    const ini = izq + pw + 12, libre = VW - ini - 120, bh = 30 * s;
    const estrecho = libre < (compacto ? 54 : 110);
    const txt = S.prorroga ? `${!estrecho && libre < 92 ? 'Extra' : 'Prórroga'} ${Math.ceil(Math.max(0, C.ultimaLlamada.prorroga - S.prorroga.t))}` : `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`;
    // Entre el panel y los botones si cabe; en pantallas estrechas, debajo de los botones de sonido y pausa.
    const bw = estrecho ? Math.min(220, VW - ini - 10) : Math.min(300, libre);
    const bx = estrecho ? VW - 10 - bw : Math.max(ini, (VW - bw) / 2), by = estrecho ? top + 54 : top + 4 * s, k = S.prorroga ? 1 - S.prorroga.t / C.ultimaLlamada.prorroga : rest / dur, urge = S.prorroga || seg <= C.ultimaLlamada.aviso;
    ctx.fillStyle = 'rgba(22,12,6,.82)'; redondo(ctx, bx, by, bw, bh, bh / 2); ctx.fill();
    ctx.strokeStyle = 'rgba(200,113,60,.7)'; ctx.lineWidth = 1.5; ctx.stroke();
    const gr = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    if (urge) { gr.addColorStop(0, '#8a2a14'); gr.addColorStop(1, '#ff7a4a'); } else { gr.addColorStop(0, '#1f6e62'); gr.addColorStop(1, '#3fe0c8'); }
    ctx.globalAlpha = urge && Math.floor(performance.now() / 300) % 2 ? .65 : 1;
    ctx.fillStyle = gr; redondo(ctx, bx + 3, by + 3, Math.max(bh - 6, (bw - 6) * k), bh - 6, (bh - 6) / 2); ctx.fill(); ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${Math.round(16 * s)}px ${F}`;
    ctx.lineWidth = 4; ctx.strokeStyle = '#160c06'; ctx.fillStyle = '#fff3dc';
    ctx.strokeText(txt, bx + bw / 2, by + bh / 2 + 1); ctx.fillText(txt, bx + bw / 2, by + bh / 2 + 1);
    ctx.textBaseline = 'alphabetic';
    if (L.vertical && offX > 210) hudCarga(offX / 2, top + ph + 30, offX - 20, F);
    else if (libre >= 240) hudCarga(bx + bw / 2, by + bh + 6, bw, F);
    else if (compacto && !estrecho) hudCarga((ini + VW - 10) / 2, top + 52, VW - ini - 10, F);
    else hudCarga(VW / 2, Math.max(top + ph + (mr > 1 ? 24 : 0), by + bh) + 6, VW - 20, F);
    // Avisos grandes: nuevo récord, reto cumplido.
    if (S.banner) {
      const b = S.banner, a = Math.min(1, b.t * 5, (2.2 - b.t) * 3), sc = 1 + Math.max(0, .35 - b.t) * 1.5;
      ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.textAlign = 'center'; ctx.translate(VW / 2, Math.max(VH * .25, by + bh + (libre < 240 ? 105 : 82))); ctx.scale(sc, sc);
      ctx.font = `900 ${Math.round(38 * s)}px "Trebuchet MS", sans-serif`; ctx.lineWidth = 7; ctx.strokeStyle = '#2a1204'; ctx.fillStyle = '#ffe08a';
      const max = (VW - 28) / sc;
      ctx.strokeText(b.s, 0, 0, max); ctx.fillText(b.s, 0, 0, max);
      if (b.sub) { ctx.font = `700 ${Math.round(18 * s)}px "Trebuchet MS", sans-serif`; ctx.lineWidth = 5; ctx.fillStyle = '#9ff3e4'; ctx.strokeText(b.sub, 0, 34 * s, max); ctx.fillText(b.sub, 0, 34 * s, max); }
      ctx.restore();
    }
  }
  let safeTop = 0, safeLeft = 0; // márgenes seguros del móvil (muesca), leídos de variables CSS
  function leerSafe() {
    const cs = getComputedStyle(document.documentElement);
    safeTop = parseFloat(cs.getPropertyValue('--sat')) || 0; safeLeft = parseFloat(cs.getPropertyValue('--sal')) || 0;
  }

  // ---------- pantallas y bucle ----------
  const $ = s => document.querySelector(s);
  function mostrar(id) {
    for (const p of ['titulo', 'pausa', 'fin', 'mejora']) $('#' + p).hidden = p !== id;
    $('#hudBotones').hidden = !(S.modo === 'juego' || S.modo === 'pausa');
    document.body.classList.toggle('jugando', S.modo === 'juego');
    if (S.modo === 'juego') medirBotones();
    const b = $('#' + id)?.querySelector('button'); if (b) setTimeout(() => b.focus({ preventScroll: true }), 30);
  }
  function empezar() { contar('partida_iniciada'); audio(); AC?.resume?.(); nuevaPartida(); mostrar(null); document.body.classList.add('jugando'); $('#hudBotones').hidden = false; }
  function alternarPausa() {
    if (S.modo === 'juego') { S.modo = 'pausa'; limpiarEntrada(); mostrar('pausa'); }
    else if (S.modo === 'pausa') { S.modo = 'juego'; mostrar(null); ultimo = performance.now(); }
  }
  function menu() { S.modo = 'titulo'; recordTitulo(); mostrar('titulo'); }
  function recordTitulo() {
    const r = numero(almacen.get(CLAVE[S.mj].record)); $('#recordTitulo').textContent = r ? `Récord (${MJ().nombre.toLowerCase()}): ${r}` : '';
    $('#rangoTitulo').textContent = textoRango(); pintarRetos($('#retosTitulo'), false);
    document.querySelectorAll('.modo').forEach(b => { const on = b.dataset.modo === S.mj; b.classList.toggle('activo', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  // Modo de juego (se recuerda): cada uno con su récord, sus retos y su rango.
  function elegirModo(mj) { if (!C.modos[mj]) return; S.mj = mj; META = METAS[mj]; almacen.set('kinzo-modo', mj); recordTitulo(); }
  document.querySelectorAll('.modo').forEach(b => b.addEventListener('click', () => elegirModo(b.dataset.modo)));
  // Compartir el resultado: Web Share si existe; si no, copiar el texto. Sin enlaces a tienda ni precios.
  function textoCompartir() {
    const R = S.resumen; if (!R) return '';
    return `Kinzo y los Engranajes · Partida ${R.modo.toLowerCase()} (${R.etiqueta}): ${R.puntos} puntos con ${R.pj}${R.nuevo ? ' (¡nuevo récord!)' : ` · récord ${R.record}`} · pila máxima ${R.pilaMax}.`;
  }
  async function compartir() {
    const texto = textoCompartir(), url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '', aviso = $('#compartidoFin');
    if (!texto) return;
    try {
      if (navigator.share) { await navigator.share({ title: 'Kinzo y los Engranajes', text: texto, ...(url ? { url } : {}) }); contar('compartido'); aviso.textContent = '¡Compartido!'; return; }
    } catch (e) { if (e?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url ? `${texto} ${url}` : texto); contar('compartido'); aviso.textContent = 'Copiado: pégalo donde quieras.'; }
    catch { aviso.textContent = texto; } // sin portapapeles: el texto queda a la vista para copiarlo a mano
  }
  $('#btnCompartir').addEventListener('click', compartir);
  $('#btnTienda')?.addEventListener('click', () => contar('clic_tienda'));
  // Botones táctiles: impulso (con su recarga dibujada) y cebo.
  const boton = (id, f) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); f(); });
  boton('#impulso', impulso); boton('#cebo', cebo);
  function pintarBotones() {
    const q = S.k.recarga > 0 ? 1 - S.k.recarga / C.impulso.recarga : 1;
    $('#impulso').style.setProperty('--carga', q.toFixed(3)); $('#impulso').classList.toggle('listo', q >= 1);
    const bloqueado = !puedeSoltar();
    for (const boton of [$('#cebo'), $('#soltar')]) if (boton.disabled !== bloqueado) boton.disabled = bloqueado;
    const coste = bloqueado ? '' : '−' + Math.min(S.pila, C.cebo.engranajes);
    if ($('#costeCebo').textContent !== coste) $('#costeCebo').textContent = coste;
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
        const e = Math.min(1.75, 108 / (P.alto || 66)); g.translate(60, 124); g.scale(e, e);
        const prev = ctx, pjPrev = S.pj; ctx = g; S.pj = id;
        try { cuerpo(id, false, 0); } finally { ctx = prev; S.pj = pjPrev; }
      }
      const n = document.createElement('strong'); n.textContent = P.nombre;
      const d = document.createElement('span'); d.className = 'descripcion'; d.textContent = P.desc;
      const rasgo = document.createElement('span'); rasgo.className = 'rasgo';
      rasgo.textContent = P.rasgo + ' · ' + (C.kinzo.pilaMaxima - (P.pilaMenos || 0));
      b.setAttribute('aria-label', P.nombre + ', ' + P.desc);
      b.append(c, n, d, rasgo); b.addEventListener('click', () => elegirPj(id)); cont.append(b);
    }
  }
  pintarPersonajes();
  [...Object.values(SPRITE), HOJA.kinzoPaseo, HOJA.pikra].forEach(im => im.addEventListener('load', () => { if (S.modo === 'titulo') pintarPersonajes(); }));

  // Portada: Kinzo da vueltas caminando (48 fotogramas horneados de su modelo 3D). Se gira arrastrando o con las flechas.
  const visor = $('#visor'), V = { t: 0, arr: null, quieto: false };
  try { V.quieto = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* sin matchMedia */ }
  if (visor) {
    visor.addEventListener('pointerdown', e => { V.arr = { x: e.clientX, t: V.t }; visor.setPointerCapture?.(e.pointerId); visor.classList.add('agarrado'); });
    visor.addEventListener('pointermove', e => { if (V.arr) V.t = V.arr.t + (e.clientX - V.arr.x) * .12; });
    const suelta = () => { V.arr = null; visor.classList.remove('agarrado'); };
    visor.addEventListener('pointerup', suelta); visor.addEventListener('pointercancel', suelta);
    visor.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') V.t -= 3; if (e.key === 'ArrowRight') V.t += 3; });
  }
  function pintarVisor(dt) {
    if (!visor || S.modo !== 'titulo' || !listo(HOJA.kinzoGiro)) return;
    const H = C.hojas.kinzoGiro, px = Math.min(devicePixelRatio || 1, 2), w = Math.round(visor.clientWidth * px), h = Math.round(visor.clientHeight * px);
    if (!w || !h) return;
    if (visor.width !== w || visor.height !== h) { visor.width = w; visor.height = h; }
    if (!V.arr && !V.quieto) V.t += dt * 10; // 10 fotogramas por segundo: una vuelta cada 4,8 s
    const i = ((Math.floor(V.t) % H.n) + H.n) % H.n, g = visor.getContext('2d');
    const e = Math.min(h * .95 / H.fh, w / H.fw), pieY = h - (H.fh - H.pie) * e - h * .02;
    g.clearRect(0, 0, w, h);
    const sombra = g.createRadialGradient(w / 2, pieY, 0, w / 2, pieY, H.unidad * e * .32);
    sombra.addColorStop(0, 'rgba(0,0,0,.55)'); sombra.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.translate(w / 2, pieY); g.scale(1, .28); g.translate(-w / 2, -pieY); g.fillStyle = sombra; g.fillRect(0, pieY - H.unidad * e * .4, w, H.unidad * e * .8); g.restore();
    g.drawImage(HOJA.kinzoGiro, (i % H.cols) * H.fw, Math.floor(i / H.cols) * H.fh, H.fw, H.fh, w / 2 - H.fw / 2 * e, pieY - H.pie * e, H.fw * e, H.fh * e);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && S.modo === 'juego') alternarPausa(); });
  addEventListener('resize', () => { if (S.modo === 'titulo') elegirMundo(); resize(); });

  let ultimo = performance.now();
  function bucle(ahora) {
    const dt = clamp((ahora - ultimo) / 1000, 0, .05); ultimo = ahora;
    if (S.modo === 'juego') paso(dt);
    dibujar(ahora); pintarVisor(dt); if (S.modo === 'juego') pintarBotones();
    requestAnimationFrame(bucle);
  }
  elegirMundo(); resize();
  Object.assign(S.k, { x: W / 2, y: lerp(L.area.y0, L.area.y1, .5) });
  recordTitulo();
  requestAnimationFrame(bucle);

  // Gancho de pruebas: solo con ?test en la URL (lectura del estado y avance simulado sin entrada).
  if (TEST) window.__kinzo = {
    elegir: i => elegirMejora(i),
    elegirPj: id => elegirPj(id),
    ponerRata: (x, y, modo = 'vaga') => { S.ratas.push({ x, y, vx: 0, vy: 0, dir: 1, modo, meta: { x, y }, lleva: 0, paso: 0, t: 0 }); },
    ratas: () => S.ratas.map(r => ({ x: r.x, y: r.y, modo: r.modo, lleva: r.lleva })),
    cebos: () => S.engranajes.filter(g => g.cebo).length,
    autoMejoras: on => { autoElegir = !!on; },
    meta: () => JSON.parse(JSON.stringify(META)),
    estado: () => ({ modo: S.modo, mj: S.mj, pj: S.pj, pilaMax: pilaMax(), mult: multTotal(), racha: S.racha, nivel: S.nivel, m: { ...S.m }, st: { ...S.st }, t: S.t, puntos: S.puntos, pila: S.pila, golpes: S.golpes, entregados: S.entregados, entregas: S.entregas,
      motivo: S.motivo, k: { x: S.k.x, y: S.k.y }, taller: { ...L.taller }, radioEntrega: radioEntrega(), duracion: duracion(), engranajes: S.engranajes.map(g => ({ x: g.x, y: g.y, quieto: g.quieto })),
      vapores: S.vapores.length, chispas: S.chispas.length, radio: radioK(), velocidad: velK(), mundo: { W, H, vertical: L.vertical } }),
    avanzar: (seg, pasoDt = 1 / 60) => { for (let t = 0; t < seg && S.modo === 'juego'; t += pasoDt) paso(pasoDt); },
    poner: (x, y) => { S.k.x = x; S.k.y = y; },
    darPila: n => { if (n && !S.pila) S.tPila = S.t; S.pila = n; },
    modo: mj => elegirModo(mj),
    impulso: () => impulso(),
    cebo: () => cebo(),
    k: () => ({ imp: S.k.imp, prot: S.k.prot, recarga: S.k.recarga, aturdido: S.k.aturdido, inv: S.k.inv }),
    valor: (n, seg) => valorEntrega(n, seg, 1),
    prevision,
    ultimaEntrega: () => S.ultima || null,
    golpe: () => { S.k.inv = 0; S.k.prot = 0; golpe({ x: S.k.x - 10, y: S.k.y }); },
    fin: () => ({ ultimaLlamada: S.ultimaLlamada, prorroga: S.prorroga ? { ...S.prorroga } : null, enMano: S.enMano, banner: S.banner?.s || null, compartir: textoCompartir() }),
    ponerEngranaje: (x, y, esCebo) => ponerEngranaje({ x, y }, null, !!esCebo),
    listo: () => [...Object.values(HOJA), ...Object.values(SPRITE), IMG.gear].every(listo),
    listaVapores: () => S.vapores.map(v => ({ x: v.p.x, y: v.p.y, fase: v.fase }))
  };
})();
