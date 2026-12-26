// Kinzo y los Engranajes — todos los números de ajuste en un solo sitio.
// Tiempos en segundos, distancias en unidades de la plaza (la plaza mide ~1200×720 en horizontal
// o ~720×1120 en vertical), velocidades en unidades por segundo.
window.KINZO_CONFIG = {
  // --- v5: dos modos. «Rápida» (60 s) es el principal, el que se comparte; «Jornada completa» es la de 3 minutos.
  // Cada modo tiene su récord, sus retos y su rango. Los tiempos absolutos (cuándo empieza cada peligro) van por modo.
  modoInicial: 'rapido',
  modos: {
    rapido: {
      nombre: 'Rápida', etiqueta: '60 s', duracion: 60,
      turnoPorNivel: 5,               // mejora «Turno largo»: segundos extra por nivel
      vaporComoTarde: 10,             // primer escape de vapor como muy tarde
      chispasEmpiezan: 30,
      ratasEmpiezan: 14, ratasCada: 6,
      umbrales: [70, 220, 450, 800, 1250, 1800, 2500, 3300, 4200] // puntos que dan a elegir una mejora
    },
    jornada: {
      nombre: 'Jornada completa', etiqueta: '3 min', duracion: 180,
      turnoPorNivel: 15,
      vaporComoTarde: 35,
      chispasEmpiezan: 90,
      ratasEmpiezan: 40, ratasCada: 8,
      umbrales: [100, 300, 650, 1150, 1800, 2600, 3600, 4800, 6200]
    }
  },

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

  // v5: entrega = porEngranaje × n × (1 + bonoPila × (n − 1)) × rapidez × racha × rango.
  // Antes era 10 × n × n: una pila de 12 valía 16 veces una de 3. Ahora vale unas 6 veces, y una pila entregada
  // pronto (poco tiempo desde que cogiste su primer engranaje) cobra hasta ×1,5.
  puntos: {
    porEngranaje: 10,
    bonoPila: 0.5,                   // cuánto premia cada engranaje extra de la pila
    bonoRapida: 0.5,                 // rapidez máxima: ×1,5 si entregas al instante…
    ventanaRapida: 10                // …y baja hasta ×1 a los 10 s de llevar la pila
  },

  // v5: el tercer golpe seguido sin entregar ya no acaba la partida: Kinzo se queda aturdido un momento,
  // se le cae toda la pila (se puede recoger), recupera las tuercas y queda protegido un rato.
  golpes: { maximosSinEntregar: 3, terminaPartida: false, aturdido: 1.0, invulnerableTrasAturdir: 2.2 },

  // v5: impulso corto (Mayúsculas o J; en el móvil, botón IMPULSO o doble toque). Protege mientras dura.
  impulso: {
    velocidad: 640,                  // velocidad del impulso sin carga
    velocidadMinimaCargado: 0.7,     // con la pila llena conserva el 70 %: sirve también cargado
    duracion: 0.2,
    invulnerable: 0.3,               // protección (desde que empieza)
    recarga: 2.4,
    rebajaEsquiva: 1.2,             // una vez por impulso, al cruzar un peligro durante el movimiento
    dobleToque: 0.3,                 // segundos entre los dos toques
    dobleToqueDistancia: 45,         // píxeles de pantalla entre los dos toques
    toleranciaToque: 10             // a partir de aquí es un arrastre del joystick
  },

  // v5: cebo (C; en el móvil, botón CEBO): suelta solo 2 engranajes; las ratas cercanas van a por ellos.
  cebo: { engranajes: 2, lanzamiento: 300, alcance: 420, velocidadRata: 185 }, // lanzamiento: lo lejos que caen (velocidad inicial)

  // v5: última llamada. En los últimos segundos Pikra avisa y una flecha señala el taller. Si se acaba el tiempo
  // con engranajes en la mano, hay una prórroga sin peligros para entregarlos; lo que no llegue cuenta poco.
  ultimaLlamada: { aviso: 10, prorroga: 4, pilaEnManoPorEngranaje: 5 },

  vapor: {
    primeroTrasEntregados: 3,        // engranajes entregados antes del primer escape…
    cada: [4.6, 3.6, 2.5],           // por tercio
    aviso: [1.7, 1.3, 0.85],
    duracion: 1.15,
    radio: 66
  },

  chispas: {
    // cuándo empiezan: en cada modo (chispasEmpiezan)
    cada: [99, 3.4, 2.3],
    aviso: [1.1, 1.1, 0.6],
    velocidad: 540,
    radio: 10
  },

  // --- v2: lo que engancha (inspirado en Flappy Bird/Crossy Road, Vampire Survivors y Subway Surfers) ---
  racha: { pasos: [1, 1.25, 1.5, 2, 2.5, 3] },   // multiplicador por entregas seguidas sin recibir golpe
  porLosPelos: { margen: 38, puntos: 25 },        // esquivar un chorro de vapor rozándolo da puntos extra
  mejoras: {
    // (los umbrales de puntos que dan a elegir una mejora están en cada modo)
    invulnerableAlVolver: 1.0
  },
  // Retos por modo: niveles de cada tipo (un tipo que falta en un modo no sale en ese modo).
  retos: {
    rapido: {
      pila: [3, 4, 5, 6, 7, 8, 10], pelos: [1, 2, 3, 4, 5], racha: [2, 3, 4, 5, 6],
      puntos: [150, 300, 500, 800, 1200, 1700, 2400], mejoras: [1, 2, 3, 4], ratas: [1, 2, 3, 4, 6], esquivas: [1, 2, 3, 5, 7]
    },
    jornada: {
      pila: [4, 5, 6, 7, 8, 9, 10, 12], pelos: [2, 3, 4, 5, 6, 8, 10], racha: [3, 4, 5, 6, 8, 10], aguanta: [60, 90, 120, 150, 180],
      puntos: [250, 600, 1100, 1800, 2800, 4000, 5500], mejoras: [2, 3, 4, 5, 6, 7], ratas: [2, 4, 6, 8, 10], esquivas: [2, 4, 6, 9, 12]
    }
  },
  rango: { bonoPorNivel: 0.1, maximo: 10 },       // cada reto cumplido sube el rango: +10 % de puntos para siempre (hasta ×2)
  fin: { espera: 0.7 },                           // segundos antes de la pantalla de fin (para ver lo que pasó)

  // --- v3: enemigos y personajes ---
  ratas: {
    maximas: [1, 2, 3],        // a la vez, por tercio (cuándo empiezan y cada cuánto, en cada modo)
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
    kinzo: { nombre: 'Kinzo', rasgo: 'Carga', desc: 'Equilibrado', altura: 78, hoja: 'kinzoPaseo', alto: 72 },
    pikra: { nombre: 'Pikra', rasgo: 'Imán', desc: 'Empieza con el Imán de cobre, pero carga 2 engranajes menos', mejoras: { iman: 1 }, pilaMenos: 2, altura: 70, hoja: 'pikra', cuadro: 10, alto: 64 },
    tic:   { nombre: 'Tic', rasgo: 'Veloz', desc: 'Pequeño y rápido, pero carga 4 engranajes menos', velocidad: 1.15, radioMenos: 5, pilaMenos: 4, altura: 44, sprite: 'assets/tic.png', alto: 40 }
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
