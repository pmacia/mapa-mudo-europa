# Mapa estable y visibilidad centralizada

> **Archivo histórico:** describe el desarrollo de GeoEspaña. Las referencias a España y a `SpainMap.tsx` son parte de la propuesta original y no describen la aplicación GeoEuropa actual.

Diseño aprobado en la conversación, con los últimos ajustes de alineación, contenido dinámico y encuadre inicial.

El mapa ocupa toda la ventana en vertical, horizontal y escritorio. Sus dimensiones, zoom y desplazamiento no dependen de la visibilidad de barras, fichas ni marcador. El encuadre inicial de cada modo centra la península y aprovecha el ancho disponible; se limita también por la altura para mantenerla completa en horizontal. El zoom manual continúa disponible. El cambio de orientación adapta el encuadre base sin reiniciar partidas.

El ojo se presenta sin fondo ni borde visible, conservando una zona táctil de 44 px. Un toque oculta todos los elementos o activa todos los elementos disponibles. Una pequeña flecha inmediatamente debajo abre sus subopciones; mantener pulsado el ojo abre el mismo menú sin ejecutar además el toque corto. El menú se ancla a esa flecha, con la punta de la caja alineada verticalmente con el centro del control. Escape y pulsación fuera cierran el menú.

Las opciones dependen del modo: barra superior, navegación, herramientas del mapa y una ficha llamada Atlas, reto, resultados o editor. El marcador independiente sólo aparece durante contrarreloj activo. Activar o desactivar individualmente el último elemento sincroniza el icono del ojo (tachado si no queda ninguno visible). Si todos se apagan individualmente, un toque en el ojo activa todos los elementos disponibles. Los cambios de modo presentan las regiones apropiadas y recuperan la interfaz.

Se retiran botones locales para minimizar y recuperar barras o fichas, incluidos los del editor. Se conserva el control de expandir la ficha Atlas, las acciones del editor y todos los controles funcionales. Ocultar conserva los hijos montados: temporizador, respuesta, borrador y sesión no se reinician. No cambia la lógica, los datos ni las reglas. Los tres temas existentes y las preferencias de reducir movimiento/transparencia se mantienen.

Alternativas consideradas: minibotón en cada barra (ocupa espacio), columna permanente de botones (acumula controles) y visibilidad centralizada (elegida por limpieza y consistencia). Frente a un menú de ajustes independiente, la versión elegida usa flecha subordinada al ojo y título Visibilidad.
