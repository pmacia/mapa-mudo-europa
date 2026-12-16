# Verificación de la interfaz inmersiva

> **Nota:** este documento es un registro histórico de comprobaciones de una iteración anterior. No certifica el estado de la aplicación en commits posteriores.

La presentación conserva los temas Clásico y Relieve Moderno claros y el tema Nocturno. Las barras se ocultan sin desmontar las sesiones de juego ni los borradores del editor.

Con el servidor de desarrollo en marcha (por defecto las pruebas usan `http://localhost:3002`):

```sh
npm run lint
npm run build
node --import tsx --test src/utils/editorGeometry.test.ts tests/tributaries.test.ts
node tests/immersive-ui.mjs
node tests/immersive-accessibility.mjs
node tests/immersive-layout.mjs
node tests/map-visibility.mjs
node tests/map-interactions.mjs
node tests/map-pinch-zoom.mjs
node tests/category-labels.mjs
node tests/atlas-search-drag.mjs
node tests/timed-hud-drag.mjs
node tests/floating-panels-drag.mjs
node tests/help-and-icons.mjs
```

Las pruebas de navegador necesitan Playwright y un navegador instalado. Admiten `BASE_URL`, `PLAYWRIGHT_MODULE` (ruta al módulo Playwright) y `BROWSER_EXECUTABLE` (ruta al navegador); no añaden dependencias a la aplicación.

Cobertura: continuidad del temporizador al redimensionar y ocultar, respuestas sin duplicación, resultados, controles táctiles, paneles recuperables, herramientas, temas, edición y exportación, desplazamiento del quiz y preferencia de reducir transparencia. Se comprueban tamaños de móvil vertical desde 360×640, horizontal, tablet y escritorio, incluidos ambos lados del punto de cambio de 1024 px.

Validación final: 15 pruebas de lógica, comprobaciones de navegador de la interfaz, TypeScript y compilación correctos. Una revisión independiente no encontró problemas críticos o importantes; su observación sobre reducir transparencia quedó corregida con una prueba de regresión. La inspección visual adicional detectó y corrigió el desbordamiento de la ficha del quiz en móvil.

Las pruebas táctiles usan emulación de Chrome; queda pendiente la comprobación en dispositivos físicos, especialmente las áreas seguras de iOS. La compilación mantiene los avisos existentes de Vite sobre `__dirname` y el tamaño del paquete JavaScript.

La revisión de visibilidad centralizada comprueba el menú dinámico, la alineación de su flecha, pulsación larga/cancelada, el ojo sincronizado con todos los elementos y el encuadre estable al abrir o cerrar fichas. El mapa llena la ventana en ambas orientaciones; el zoom inicial encuadra Europa con 16 px de margen, limitado por ancho y altura. El desplazamiento y el zoom admiten ratón y tacto.

La revisión independiente de esta segunda iteración detectó y verificó tres correcciones: desplazamiento del fondo en edición (sin interferir con los tiradores), acceso real a los botones de zoom sobre el quiz vertical e inclusión de Portugal en el encuadre inicial. `map-interactions.mjs` reprodujo los tres problemas antes de corregirlos y pasa después de los cambios.

Etiquetas por categoría: se comprueba que los ríos puedan ocultar sus nombres sin afectar afluentes ni relieve; las categorías ausentes quedan bloqueadas; el interruptor global conserva la selección y los juegos mantienen su modo mudo. Los paneles grandes recuperan cierre directo y se reabren desde Visibilidad. El Atlas diferencia expandir/reducir de ocultar mediante iconos distintos.

Búsqueda del Atlas desplazable: el título permite arrastrar con ratón/tacto y mover con las flechas del teclado. La prueba comprueba posición, límites al cambiar el tamaño de pantalla y selección de resultados tras desplazar la ventana.

El marcador superior de contrarreloj admite arrastre con ratón o tacto y movimiento con teclado desde su asa. Las comprobaciones cubren continuidad del reloj, conservación de posición al ocultar/restaurar, límites de pantalla, valores completos a 360/390 px y ausencia de respuestas accidentales al mover con flechas.

Los paneles de Atlas, retos, resultados y edición se desplazan desde su cabecera, conservando el desplazamiento interno del contenido. La posición se conserva al ocultar/mostrar y se adapta al expandir o redimensionar; cada modo comienza en su disposición inicial. Las pruebas cubren arrastre con ratón/tacto/teclado, scroll táctil del quiz, borrador del editor y movimiento independiente del marcador y la pregunta.

Iconos y ayuda: `public/icons/favicon.svg` es la fuente vectorial de los favicons SVG/PNG/ICO y los iconos de instalación. `scripts/generate-app-icons.mjs` genera todos los tamaños y mantiene compatibles las rutas antiguas; admite las mismas variables Playwright y navegador que las pruebas. El manifiesto usa los iconos de 192/512 px con zona segura para recorte y Apple usa 180 px.

El manual integrado incluye interfaz, paneles, editor y atajos; usa los datos actuales para sus recuentos. Las reglas y ayudas se contrastaron con el juego: pista de Ubicar 30→20 puntos, 50:50 de un solo uso sin penalización, y contrarreloj sin pista. Los atajos de edición se comparten entre su ficha de ayuda y el manual. Las flechas de contrarreloj no envían respuestas mientras hay un diálogo modal abierto.

Zoom táctil con dos dedos: se comprueban escala proporcional, anclaje al punto medio, desplazamiento simultáneo, límites de zoom, continuidad con un dedo, cancelación y ausencia de respuestas accidentales. Se verifica que el zoom del navegador no cambie y que los controles de contrarreloj sigan respondiendo en móvil vertical y horizontal.
