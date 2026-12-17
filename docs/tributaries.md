# Afluentes europeos

El catálogo incluye ocho afluentes como **contenido de ampliación**. No son un inventario completo ni una lista obligatoria para 1.º de ESO. El currículo estatal formula los criterios de Geografía para 1.º y 2.º conjuntamente y no prescribe este listado concreto; por eso aparecen como ampliación. [Real Decreto 217/2022 (BOE)](https://www.boe.es/eli/es/rd/2022/03/29/217/con). El interruptor está desactivado al iniciar; se puede activar en Capas para estudiar relaciones entre ríos.

| Río receptor | Afluentes incluidos |
| --- | --- |
| Danubio | Tisza, Sava, Drava, Prut |
| Duero | Esla, Pisuerga |
| Volga | Oká |
| Don | Donets |

Los afluentes comparten geometría de río, se pueden filtrar por separado y mantienen su relación con el cauce receptor mediante `parentRiverId`. El editor impide autorreferencias y ciclos, conserva la vertiente del receptor y avisa antes de eliminar o cambiar de categoría un río que tenga afluentes asociados.

## Precisión de los recorridos

Los trazados son esquemáticos y didácticos, adaptados al mapa europeo. Sirven para reconocer la relación entre los cursos, no para medir distancias ni sustituir cartografía hidrográfica detallada. Sus vértices se pueden ajustar con el editor.

El último tramo SVG de cada afluente termina en un vértice compartido con el trazado de su río receptor. Las ocho confluencias se comprueban en las pruebas del catálogo. La red de partida procede de [Natural Earth 1:10m](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/).

