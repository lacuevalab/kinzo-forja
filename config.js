// Kinzo y la Forja — todos los números de ajuste en un solo sitio.
// Tiempos en segundos, distancias en unidades de la plaza (la plaza mide ~1200×720 en horizontal
// o ~720×1120 en vertical), velocidades en unidades por segundo.
window.KINZO_CONFIG = {
  partida: { duracion: 180 },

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

  forja: {
    calorInicial: 78,
    calorMaximo: 100,
    enfriamiento: [1.9, 2.6, 3.4],   // calor perdido por segundo, por tercio
    calorPorEngranaje: 6,
    calorBonoPorPila: 2,             // extra por cada engranaje de la pila (premia pilas grandes)
    radioEntrega: 64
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

  sonido: { volumen: 0.5 }
};
