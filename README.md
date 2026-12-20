# Kinzo y la Forja

Juego arcade corto (3 minutos) en la plaza de Ferrum. Kinzo apila engranajes de cobre en su sombrero y los lleva a la Piedra de la Forja antes de que se enfríe, esquivando vapor y chispas.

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
- Cada entrega recalienta la forja. Si la forja se apaga, se acaba la partida.
- El vapor sale de las rejillas tras un silbido y un círculo de aviso. Si te alcanza, pierdes la mitad de la pila (los engranajes caen y puedes recogerlos).
- Tres golpes sin entregar nada también acaban la partida.
- Las chispas cruzan en línea recta desde la mitad de la partida. En el último tercio vienen vapor y chispas juntos y con menos aviso.
- Si aguantas 3 minutos, ganas. El récord se guarda en este navegador.

## Versión 2: lo que engancha

Inspirado en tres minijuegos muy adictivos (solo la idea, nada copiado):

- **Flappy Bird / Crossy Road, «una más»:** récord siempre visible durante la partida, aviso de «¡Nuevo récord!» al superarlo, la pantalla de fin dice cuánto te faltó y Enter o Espacio reinician al instante.
- **Vampire Survivors, elegir 1 de 3:** al llegar a ciertos puntos la partida se pausa y eliges una mejora (Imán de cobre, Sandalias ligeras, Sombrero ancho, Fuelle, Brasas vivas, Tuerca de repuesto, Oído fino). Cada partida acaba siendo distinta.
- **Subway Surfers, retos y rango:** siempre hay 3 retos activos. Cada reto cumplido sube el rango de forjador, que da un +10 % de puntos para siempre (hasta ×2), y se cambia por otro más difícil.
- **Sensación:** racha (×1,25 a ×3 por entregas seguidas sin golpe), «¡Por los pelos!» al rozar un chorro de vapor sin que te toque (+25) y vibración en Android.

Los números están en `config.js` (`racha`, `porLosPelos`, `mejoras`, `rango`, `fin`). Las mejoras, los retos y el rango son propuestas nuevas, no canon.

## Versión 3: enemigos y personajes

- **Ratas de hollín** (desde el segundo 40; 1, 2 y 3 a la vez según el tercio): pasean por la plaza y, si llevas 3 o más engranajes, te persiguen con los ojos encendidos. Si te tocan, roban 2 y huyen hacia el borde. Sin carga eres más rápido que ellas: alcánzalas y sueltan el botín. Nuevo reto: «Recupera N engranajes de las ratas».
- **Elige personaje** en el título: **Kinzo** (equilibrado) y **Pikra** (empieza con el Imán de cobre, pero carga 2 engranajes menos), dibujado en 2D a partir de su ficha. **Tic** aparece como «próximamente» hasta tener su modelo.
- **Tic** ya es jugable: pequeño y rápido, pero carga 4 engranajes menos.
- **Pikra, Tic y el taller de la Forja** usan sprites 2D renderizados de sus modelos 3D (GLB del repo privado `zardharian-world`, rama `assets/glb-kinzo`, commit 7c7d333). Los GLB nunca se suben a este repo, que es público: solo van estos PNG pequeños.
- Las ratas y las ventajas de cada personaje son propuestas nuevas, no canon.

## Ajustar números

Todos los números del juego están en `config.js`: velocidad, freno por engranaje, enfriamiento de la forja por tercio, frecuencia y aviso del vapor y las chispas, puntos, etc. Basta con editarlo y recargar la página.

Añadir `?seed=123` a la URL fija el azar, útil para repetir una partida.

## Pruebas

`node pruebas/prueba.mjs [carpeta-capturas]` usa el Chromium de Playwright para probar:

- en escritorio: teclado, recoger, frenar, entregar, multiplicador, soltar, vapor, golpe, chispas y fin con récord;
- en móvil emulado (Android): mundo vertical, joystick táctil, botón SOLTAR, que no haya desbordamiento y la pausa automática al salir de la app;
- PWA: manifiesto e iconos válidos, service worker activo, y que el juego se abra y se juegue sin conexión;
- en todos: que no haya errores de consola ni peticiones externas.

Las capturas están en `capturas/`.

## Antes de publicar

- **Canon:** el vapor, las chispas y la pila en el sombrero son propuestas nuevas, no canon. Tomy decide si lo son.
- **Spoilers:** Tomy revisa el juego contra su lista de «spoilers reservados».
- **Publicación:** nada se publica ni se anuncia sin el sí expreso de Tomy.

## Recursos

- `assets/engranaje-cobre.png` y `assets/piedra-de-la-forja.png`: los dos recursos del paquete marcados para usar.
- `assets/kinzo-retrato.png`: versión reducida de `kinzo.png`, solo para la pantalla de título.
- Todo lo demás está dibujado por código, incluido Kinzo en el juego.

## Sin comprobar

- La instalación real en un móvil (solo se probó el service worker y el modo sin conexión en Chromium).
- Cómo se siente en un Galaxy real (tacto, rendimiento, muescas de pantalla).
- El sonido: se genera con Web Audio, pero en pruebas sin pantalla no se puede oír.
- La dificultad y la diversión: los números de `config.js` son un primer ajuste y hay que jugarlo.
