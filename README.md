# Kinzo y los Engranajes

Juego arcade corto (3 minutos) en la plaza de Ferrum. Kinzo apila engranajes de cobre en su sombrero y los lleva al Taller de Pikra antes de que acabe la jornada, esquivando vapor, chispas y ratas de hollín.

Es HTML, CSS y JavaScript sin librerías ni CDN, y no hace peticiones fuera de sus propios archivos. Coste: 0 €.

## Jugar

- Abre `index.html` desde un servidor local, por ejemplo: `python3 -m http.server` en esta carpeta y luego `http://localhost:8000`.
- **Teclado:** flechas o WASD para moverte, Espacio para soltar la pila de golpe, P o Esc para pausar.
- **Móvil:** arrastra un dedo en cualquier sitio (joystick flotante). Para soltar, toca con un segundo dedo o pulsa el botón SOLTAR.

## Instalar como app (PWA)

El juego es una PWA: tiene manifiesto, iconos y un service worker (`sw.js`) que lo guarda para jugar sin conexión.

- Servido por https (por ejemplo, GitHub Pages), en el móvil Chrome ofrece «Instalar app» o «Añadir a pantalla de inicio».
- Al cambiar archivos del juego, sube `VERSION` en `sw.js` para que los móviles descarguen la versión nueva.
- En GitHub Pages: Settings → Pages → «Deploy from a branch», rama `main`, carpeta `/ (root)`. Ojo: eso hace el juego **público** para quien tenga la dirección.

## Reglas

- Cada entrega da `10 × n × n` puntos, siendo n los engranajes que llevas: una pila grande vale mucho más.
- Cuantos más engranajes lleves, más lento vas y más ancho eres.
- Se entrega en el banco del Taller de Pikra (abajo a la izquierda, o abajo en vertical). Pikra se gira hacia ti y saluda con cada entrega.
- El vapor sale de las rejillas tras un silbido y un círculo de aviso. Si te alcanza, pierdes la mitad de la pila (los engranajes caen y puedes recogerlos).
- Tres golpes sin entregar nada también acaban la partida.
- Las chispas cruzan en línea recta desde la mitad de la partida. En el último tercio vienen vapor y chispas juntos y con menos aviso.
- La jornada dura 3 minutos: gana quien más puntos haga. El récord se guarda en este navegador.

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

## Ajustar números

Todos los números del juego están en `config.js`: velocidad, freno por engranaje, radio de entrega del taller, frecuencia y aviso del vapor y las chispas, puntos, etc. Basta con editarlo y recargar la página.

Añadir `?seed=123` a la URL fija el azar, útil para repetir una partida.

## Pruebas

`node pruebas/prueba.mjs [carpeta-capturas]` usa el Chromium de Playwright para probar:

- en escritorio: portada con Kinzo en 3D, teclado, recoger, frenar, entregar en el taller, multiplicador, soltar, vapor, golpe, chispas y fin con récord;
- en móvil emulado (Android): mundo vertical, joystick táctil, botón SOLTAR, que no haya desbordamiento y la pausa automática al salir de la app;
- PWA: manifiesto e iconos válidos, service worker activo, y que el juego se abra y se juegue sin conexión;
- en todos: que no haya errores de consola ni peticiones externas.

Las capturas están en `capturas/`.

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
