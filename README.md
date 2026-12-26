# Kinzo y los Engranajes

Juego arcade corto (60 segundos en la partida rápida, 3 minutos en la jornada completa) en la plaza de Ferrum. Kinzo apila engranajes de cobre en su sombrero y los lleva al Taller de Pikra antes de que acabe la jornada, esquivando vapor, chispas y ratas de hollín.

El juego usa HTML, CSS y JavaScript sin librerías ni CDN. Al servirlo por HTTP o HTTPS, el contador existente registra eventos agregados en el mismo origen. Se omite en modo de prueba, sin conexión detectada y en archivos locales.

## Propuesta experimental de jugabilidad

La rama local `codex/kinzo-mecanicas` parte de `fb069fd`. Las reglas nuevas están pendientes de la prueba de Tomy. Se conservan las partidas de 60 y 180 segundos, la fórmula de entrega, las mejoras, los personajes y las claves de progreso.

- **Entrega o una más.** La franja muestra la capacidad del personaje, el valor de ir al taller ahora y el total con una pieza nueva al mismo ritmo. La barra ámbar indica el tiempo restante del bono. Las cifras varían en el trayecto. Una pieza caída conserva la hora de inicio de la pila y recuperarla puede bajar el bono.
- **Esquiva.** Cruzar un peligro durante los 0,2 s de movimiento devuelve 1,2 s de recarga una vez por impulso. Los 0,1 s finales de protección permiten escapar sin recibir la rebaja. Se ajusta con `impulso.rebajaEsquiva` en `config.js`. El valor 0 desactiva la recompensa.
- **Persecución.** La exclamación marca a una rata que persigue, la marca de verificación indica que va a por el cebo y el número señala el botín recuperable. Para recuperarlo hay que volver a tocarla o seguirla de cerca. Perder las primeras piezas ya no bloquea la aparición de las siguientes.
- **Peligros y prórroga.** El círculo de aviso sigue el radio real de impacto del vapor al cambiar la pila. Durante los cuatro segundos de prórroga se bloquean CEBO y SOLTAR para evitar el final accidental.
- **Giro.** La plaza mantiene su orientación hasta la siguiente partida para preservar las posiciones. Si giras de vertical a horizontal a mitad del turno, la plaza se ve más pequeña.

## Jugar

- Abre `index.html` desde un servidor local, por ejemplo: `python3 -m http.server` en esta carpeta y luego `http://localhost:8000`.
- **Teclado:** flechas o WASD para moverte, Mayúsculas (o J) para el impulso, C para soltar un cebo de 2 engranajes, Espacio para soltar la pila de golpe, P o Esc para pausar.
- **Móvil.** Arrastra en la plaza para moverte. El botón IMPULSO y el doble toque conservan el último rumbo al soltar el dedo. CEBO muestra cuántas piezas gastas y SOLTAR tira la pila. Un segundo dedo sobre la plaza se ignora.

## Instalar como app (PWA)

El juego es una PWA: tiene manifiesto, iconos y un service worker (`sw.js`) que lo guarda para jugar sin conexión.

- Servido por https (por ejemplo, GitHub Pages), en el móvil Chrome ofrece «Instalar app» o «Añadir a pantalla de inicio».
- Al cambiar archivos del juego, sube `VERSION` en `sw.js` para que los móviles descarguen la versión nueva.
- En GitHub Pages: Settings → Pages → «Deploy from a branch», rama `main`, carpeta `/ (root)`. Ojo: eso hace el juego **público** para quien tenga la dirección.

## Reglas

- Cada entrega da `10 × n × (1 + 0,5 × (n − 1))` puntos, siendo n los engranajes que llevas, por la rapidez (hasta ×1,5 si la entregas pronto). Hasta la v4 eran `10 × n × n` (ver Versión 5).
- Cuantos más engranajes lleves, más lento vas y más ancho eres.
- Se entrega en el banco del Taller de Pikra (abajo a la izquierda, o abajo en vertical). Pikra se gira hacia ti y saluda con cada entrega.
- El vapor sale de las rejillas tras un silbido y un círculo de aviso. Si te alcanza, pierdes la mitad de la pila (los engranajes caen y puedes recogerlos).
- Al tercer golpe sin entregar, Kinzo se queda aturdido y se le cae la pila (desde la v5 ya no acaba la partida).
- Las chispas cruzan en línea recta desde la mitad de la partida. En el último tercio vienen vapor y chispas juntos y con menos aviso.
- La partida rápida dura 60 s y la jornada completa 3 minutos: gana quien más puntos haga. El récord se guarda en este navegador.

## Versión 2: lo que engancha

Inspirado en tres minijuegos muy adictivos (solo la idea, nada copiado):

- **Flappy Bird / Crossy Road, «una más»:** récord siempre visible durante la partida, aviso de «¡Nuevo récord!» al superarlo, la pantalla de fin dice cuánto te faltó y Enter o Espacio reinician al instante.
- **Vampire Survivors, elegir 1 de 3:** al llegar a ciertos puntos la partida se pausa y eliges una mejora (Imán de cobre, Sandalias ligeras, Sombrero ancho, Mesa ancha, Turno largo, Tuerca de repuesto, Oído fino). Cada partida acaba siendo distinta.
- **Subway Surfers, retos y rango:** siempre hay 3 retos activos. Cada reto cumplido sube el rango de mecánico, que da un +10 % de puntos para siempre (hasta ×2), y se cambia por otro más difícil.
- **Sensación:** racha (×1,25 a ×3 por entregas seguidas sin golpe), «¡Por los pelos!» al rozar un chorro de vapor sin que te toque (+25) y vibración en Android.

Los números están en `config.js` (`racha`, `porLosPelos`, `mejoras`, `rango`, `fin`). Las mejoras, los retos y el rango son propuestas nuevas, no canon.

## Versión 3: enemigos y personajes

- **Ratas de hollín** (desde el segundo 40; 1, 2 y 3 a la vez según el tercio): pasean por la plaza y, si llevas 3 o más engranajes, te persiguen con los ojos encendidos. Si te tocan, roban 2 y huyen hacia el borde. Sin carga eres más rápido que ellas: alcánzalas y sueltan el botín. Nuevo reto: «Recupera N engranajes de las ratas».
- **Elige personaje** en el título: **Kinzo** (equilibrado) y **Pikra** (empieza con el Imán de cobre, pero carga 2 engranajes menos), dibujado en 2D a partir de su ficha. **Tic** aparece como «próximamente» hasta tener su modelo.
- **Tic** ya es jugable: pequeño y rápido, pero carga 4 engranajes menos.
- **Pikra, Tic y el taller de la Forja** (v3) usaban sprites 2D renderizados de sus modelos 3D (GLB del repo privado `zardharian-world`, rama `assets/glb-kinzo`, commit 7c7d333). Los GLB nunca se suben a este repo, que es público: solo van estos PNG pequeños.
- Las ratas y las ventajas de cada personaje son propuestas nuevas, no canon.

## Versión 4: Kinzo y los Engranajes

- **Sin forja:** se quitan la Piedra de la Forja, el calor y la partida perdida por frío. Ahora se entrega en el **Taller de Pikra**, un banco de madera con tolva de cobre en la plaza. La partida acaba al terminar la jornada o con 3 golpes sin entregar.
- **Mejoras nuevas** en lugar de Fuelle y Brasas: **Mesa ancha** (entregas desde más lejos) y **Turno largo** (+15 s de jornada por nivel).
- **Personajes en 3D:** Kinzo camina con 16 fotogramas renderizados de su modelo 3D animado (antes estaba dibujado en código) y Pikra usa un render nuevo de su modelo. Pikra atiende el taller: se gira hacia el jugador y saluda al recibir engranajes. Si juegas con Pikra, quien atiende es Kinzo.
- **Portada nueva:** Kinzo en 3D da vueltas caminando y se puede girar arrastrando; menú a la derecha y, en el móvil, el botón JUGAR siempre a mano.
- **HUD nuevo:** panel de puntos con récord y tuercas, y reloj de la jornada como barra (rojo en los últimos 20 s). La pantalla de fin resume engranajes, viajes y la pila mayor.
- Las hojas de sprites (`assets/kinzo-paseo.png`, `assets/kinzo-giro.png`, `assets/pikra-taller.png`) se hornean fuera del juego con three.js desde los GLB, que siguen sin subirse a este repo. El juego sigue sin librerías ni CDN. Sus medidas están en `config.js` (`hojas`).
- El taller en la plaza, las mejoras nuevas y que Pikra salude son propuestas nuevas, no canon.

## Versión 5: pack P0 de jugabilidad

Todo lo de esta versión es **propuesta, no canon**.

- **Partida rápida de 60 s (modo principal, el que se comparte).** La de 3 minutos queda como «Jornada completa». Se elige en la portada y se recuerda. Cada modo tiene su récord, sus retos y su rango. La jornada conserva el récord y los retos guardados antes (claves `kinzo-record` y `kinzo-meta`). La rápida usa `kinzo-record-rapido` y `kinzo-meta-rapido`. En la rápida, los peligros llegan antes: vapor como muy tarde a los 10 s, ratas a los 14 s y chispas a los 30 s. Las mejoras salen con menos puntos (`modos` en `config.js`). Por qué: 60 s cabe en cualquier rato y es lo que se comparte; en 3 minutos los peligros llegaban demasiado tarde para una partida corta.
- **Impulso:** Mayúsculas o J; en el móvil, botón IMPULSO o doble toque. Dura 0,2 s a 640 unidades/s y conserva al menos el 70 % yendo cargado. Protege 0,3 s del vapor, las chispas y las ratas, y cada peligro librado cuenta como «¡Esquiva!» (reto nuevo: «Libra N peligros con el impulso»). Recarga en 2,4 s: un arco a los pies de Kinzo y el aro del botón se llenan, y se ponen verdín cuando está listo.
- **Última llamada:** a falta de 10 s, Pikra lo anuncia (aviso, bocadillo y sonido). Si llevas pila, una flecha y una guía de puntos señalan el taller. Si se acaba el tiempo con engranajes en la mano, hay una **prórroga de 4 s sin peligros**: el vapor y las chispas desaparecen y las ratas huyen. Lo que entregues cuenta entero. Si no llegas, cada engranaje en la mano vale 5 puntos (× rango), así que no se pierde sin más, pero vale bastante menos que entregarlo.
- **Cebo:** C, o botón CEBO. Suelta solo 2 engranajes, lanzados hacia atrás. Las ratas que estén a menos de 420 de un cebo van a por él antes que a por ti, y huyen con lo que cogen (si las alcanzas, lo sueltan, como antes). Espacio y SOLTAR siguen tirando toda la pila.
- **Pantalla final compartible:** personaje, modo, puntos, récord y pila máxima. El botón COMPARTIR usa Web Share (texto y dirección del juego); si no existe, copia el texto al portapapeles, y si eso tampoco se puede, lo deja a la vista para copiarlo a mano. Sin enlaces a tienda ni precios.

Equilibrio elegido (números en `config.js`, sin comprobar en partidas reales):

- **Castigo suavizado** (`golpes`): el tercer golpe seguido ya no acaba la partida. Kinzo se queda aturdido 1 s, se le cae toda la pila al suelo (se puede recoger), recupera las tuercas y queda protegido 2,2 s más. Por qué: acabar de golpe una partida de 60 s se siente injusto y corta el «una más». Perder la pila y un segundo ya es castigo claro. Con `terminaPartida: true` vuelve lo de antes.
- **Puntuación** (`puntos`): `10 × n × (1 + 0,5 (n − 1)) × rapidez`, donde rapidez va de ×1,5 (entrega inmediata) a ×1 (a los 10 s de coger el primer engranaje de la pila). Antes, una pila de 12 valía 16 veces una de 3 y no compensaba nunca entregar pronto. Ahora vale unas 6,5 veces, y tres pilas de 4 entregadas rápido (3 × 150 × ~1,3 ≈ 585) compiten con una de 12 lenta (780) que además arriesga más. Los umbrales de las mejoras y los retos de puntos se bajaron en consecuencia.

## Ajustar números

Todos los números del juego están en `config.js`: velocidad, freno por engranaje, radio de entrega del taller, frecuencia y aviso del vapor y las chispas, puntos, etc. Basta con editarlo y recargar la página.

Añadir `?seed=123` a la URL fija el azar, útil para repetir una partida.

## Pruebas

`node pruebas/prueba.mjs [carpeta-capturas]` usa el Chromium de Playwright para probar:

- en escritorio: portada con Kinzo en 3D, teclado, recoger, frenar, entregar en el taller, multiplicador, soltar, vapor, golpe, chispas y fin con récord;
- en móvil emulado (Android): mundo vertical, joystick táctil, botón SOLTAR, que no haya desbordamiento y la pausa automática al salir de la app;
- v5: modo rápido de 60 s y récord y retos separados por modo, puntuación nueva, impulso (teclado, botón y doble toque) con recarga y esquiva del vapor, cebo con ratas, castigo suavizado, última llamada y prórroga (entregando y sin entregar), y Compartir (Web Share simulado y portapapeles);
- PWA: manifiesto e iconos válidos, service worker activo, y que el juego se abra y se juegue sin conexión;
- en todos: que no haya errores de consola ni peticiones externas.

La batería incluye los casos de `pruebas/mecanicas.mjs` para la persecución, el bono de rapidez, los gestos con dos dedos, la previsión de entrega, la prórroga, el giro y la selección en 320 × 568. Con Playwright disponible se puede indicar el ejecutable de Chromium del sistema y guardar las nuevas capturas fuera del repositorio.

```sh
CHROMIUM=/usr/bin/chromium node pruebas/prueba.mjs ../capturas-kinzo
```

El servidor de pruebas escucha solo en la dirección local. Las capturas históricas están en `capturas/`.

## Antes de publicar

- **Canon:** el vapor, las chispas y la pila en el sombrero son propuestas nuevas, no canon. Tomy decide si lo son.
- **Spoilers:** Tomy revisa el juego contra su lista de «spoilers reservados».
- **Publicación:** nada se publica ni se anuncia sin el sí expreso de Tomy.

## Recursos

- `assets/engranaje-cobre.png`: recurso del paquete marcado para usar.
- `assets/kinzo-paseo.png` y `assets/kinzo-giro.png`: Kinzo renderizado de `kinzo-caminando.glb` (paseo de perfil y vuelta completa para la portada).
- `assets/pikra-taller.png`: Pikra renderizada de su GLB (5 giros, quieta y saludando, y de perfil para jugar). `assets/tic.png`: Tic.
- La plaza, el taller, las ratas y los respaldos de Kinzo y Pikra (si no carga su imagen) están dibujados por código.

## Sin comprobar

- La instalación real en un móvil (solo se probó el service worker y el modo sin conexión en Chromium).
- Cómo se siente en un Galaxy real (tacto, rendimiento, muescas de pantalla).
- El sonido: se genera con Web Audio, pero en pruebas sin pantalla no se puede oír.
- La dificultad y la diversión: los números de `config.js` son un primer ajuste y hay que jugarlo.
- v5: el doble toque y los botones IMPULSO y CEBO en un Samsung real (en pruebas solo con toques simulados), y si los botones tapan algo en pantallas con muesca.
- v5: el equilibrio del modo rápido (cuándo llegan los peligros, umbrales de mejoras, retos) y de la nueva puntuación, sin partidas de personas reales.
- v5: Compartir con Web Share real en Android (en pruebas se simula; el portapapeles sí se probó en Chromium).
