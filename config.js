// Kinzo y los Engranajes — todos los números de ajuste en un solo sitio.
// Tiempos en segundos, distancias en unidades de la plaza (la plaza mide ~1200×720 en horizontal
// o ~720×1120 en vertical), velocidades en unidades por segundo.
window.KINZO_CONFIG = {
  partida: { duracion: 180, turnoPorNivel: 15 }, // mejora «Turno largo»: segundos extra por nivel

  kinzo: {
    velocidad: 270,          // sin carga
    frenoPorEngranaje: 0.065, // cada engranaje quita un 6,5 % de velocidad…
    velocidadMinima: 0.38,    // …hasta un mínimo del 38 %
    radio: 17,                // tamaño del blanco sin carga
    radioPorEngranaje: 2.6,   // cada engranaje lo hace más ancho
    pilaMaxima: 14,
    invulnerable: 1.3         // tras un golpe
  },

  engranajes: {
    radioRecogida: 22,
    enSueloInicial: 1,        // el primero está a la vista
    enSueloMaximo: [3, 4, 5], // por tercio de partida
    cadaAparicion: 1.1,
    distanciaMinimaAKinzo: 140
  },

  taller: {
    radioEntrega: 64,                // distancia al banco de Pikra para entregar la pila
    mesaPorNivel: 22                 // mejora «Mesa ancha»: radio extra por nivel
  },

  puntos: { porEngranaje: 10 },      // entrega = porEngranaje × n × n (el multiplicador es el tamaño de la pila)

  golpes: { maximosSinEntregar: 3 },

  vapor: {
    primeroTrasEntregados: 3,        // engranajes entregados antes del primer escape…
    primeroComoTarde: 35,            // …o a este segundo, lo que llegue antes
    cada: [4.6, 3.6, 2.5],           // por tercio
    aviso: [1.7, 1.3, 0.85],
    duracion: 1.15,
    radio: 66
  },

  chispas: {
    empiezan: 90,                    // a mitad de partida
    cada: [99, 3.4, 2.3],
    aviso: [1.1, 1.1, 0.6],
    velocidad: 540,
    radio: 10
  },

  // --- v2: lo que engancha (inspirado en Flappy Bird/Crossy Road, Vampire Survivors y Subway Surfers) ---
  racha: { pasos: [1, 1.25, 1.5, 2, 2.5, 3] },   // multiplicador por entregas seguidas sin recibir golpe
  porLosPelos: { margen: 38, puntos: 25 },        // esquivar un chorro de vapor rozándolo da puntos extra
  mejoras: {
    umbrales: [120, 400, 900, 1700, 2900, 4500, 6500, 9000, 12000], // puntos de la partida que dan a elegir una mejora
    invulnerableAlVolver: 1.0
  },
  rango: { bonoPorNivel: 0.1, maximo: 10 },       // cada reto cumplido sube el rango: +10 % de puntos para siempre (hasta ×2)
  fin: { espera: 0.7 },                           // segundos antes de la pantalla de fin (para ver lo que pasó)

  // --- v3: enemigos y personajes ---
  ratas: {
    empiezan: 40,              // segundo en que aparece la primera
    maximas: [1, 2, 3],        // a la vez, por tercio
    cada: 8,                   // segundos entre apariciones
    velocidad: 110,            // paseando
    velocidadPersigue: 170,    // cuando vas cargado (más rápida que Kinzo con 5+ engranajes)
    velocidadHuye: 165,        // con el botín: Kinzo sin carga la alcanza, cargado no
    persigueDesde: 3,          // engranajes en la pila para que te persigan
    vision: 380,
    roba: 2,
    radio: 15,
    distanciaTaller: 120       // no se acercan al taller
  },
  // Personajes. «hoja» es una hoja de sprites renderizada de su modelo 3D (ver hojas, abajo); «alto» es lo que mide
  // el modelo en la plaza y «altura», dónde se apoya la pila de engranajes.
  personajes: {
    kinzo: { nombre: 'Kinzo', desc: 'Equilibrado', altura: 78, hoja: 'kinzoPaseo', alto: 72 },
    pikra: { nombre: 'Pikra', desc: 'Empieza con el Imán de cobre, pero carga 2 engranajes menos', mejoras: { iman: 1 }, pilaMenos: 2, altura: 70, hoja: 'pikra', cuadro: 10, alto: 64 },
    tic:   { nombre: 'Tic', desc: 'Pequeño y rápido, pero carga 4 engranajes menos', velocidad: 1.15, radioMenos: 5, pilaMenos: 4, altura: 44, sprite: 'assets/tic.png', alto: 40 }
  },

  // Hojas de sprites horneadas de los GLB (que no se suben a este repo): fotogramas de fw×fh en filas de «cols»;
  // «pie» es la fila de píxeles donde caen los pies y «unidad» lo que mide en píxeles el modelo entero.
  hojas: {
    kinzoPaseo: { src: 'assets/kinzo-paseo.png', fw: 116, fh: 183, cols: 8, n: 16, pie: 167.3, unidad: 162.7, quieto: 4 },
    kinzoGiro:  { src: 'assets/kinzo-giro.png', fw: 162, fh: 236, cols: 8, n: 48, pie: 217.1, unidad: 208.2 },
    // Pikra: 5 giros quieta (0–4), los mismos saludando (5–9) y de perfil para jugar (10).
    pikra:      { src: 'assets/pikra-taller.png', fw: 110, fh: 169, cols: 11, n: 11, pie: 157.2, unidad: 146.4, giros: [-50, -25, 0, 25, 50] }
  },

  sonido: { volumen: 0.5 }
};
