# Grafo local de Melilla (Fase 1)

Red de calles y caminos de Melilla para generar rutas de carrera. Es un **dato de entrada**: todavía no hay generador, catálogo ni interfaz.

> **Nada de este grafo está verificado ni marcado como seguro.** Entrar en el grafo solo significa que OpenStreetMap lo describe como transitable y que no cae en una exclusión conocida. Toda ruta debe validarse sobre el terreno antes de considerarse segura.

## Origen, licencia y atribución
- Fuente: API oficial de OpenStreetMap (`/api/0.6/map`), 9 celdas de ~0,02°, fecha de extracción en `meta.extractedAt`.
- Licencia: **ODbL 1.0** (<https://opendatacommons.org/licenses/odbl/1-0/>). Atribución obligatoria: **© OpenStreetMap contributors**.
- `public/data/melilla/graph.json` es una *base de datos derivada*: si se redistribuye o modifica debe mantener la atribución y compartirse bajo la misma licencia. El aviso está en `meta.license` y en `public/data/melilla/NOTICE.txt`. (Esto no es asesoramiento legal.)
- Los mapas que se dibujen con estos datos deben mostrar la atribución.

## Reglas de exclusión (`rules.ts`, `build.ts`)
| Regla | Criterio |
|---|---|
| Fuera de Melilla | El tramo (muestreado cada 10 m) no está dentro del límite administrativo (relación OSM de Melilla). Quita Marruecos y el mar |
| Tipo no transitable | `motorway`, `trunk`, `steps`, `corridor`, `construction`… |
| Áreas | `area=yes` (plazas dibujadas como polígono) |
| Acceso | `access` = `no`, `private`, `military`, `customers`, `delivery`, `permit`, `restricted`, `emergency`, `agricultural`, `forestry`. Conservador: se excluye aunque haya `foot=yes` |
| `foot=no` | Excluido |
| Aparcamientos y garajes | `service` = `parking_aisle`, `driveway`, `drive-through`, `emergency_access` |
| Recintos militares | Cualquier tramo con un punto dentro de un polígono `landuse=military` o `military=*`, **tenga o no etiquetas de acceso**, más 5 m de margen |
| Aeropuerto | Polígono `aeroway=aerodrome` (relación) y áreas `apron/terminal/hangar/helipad`, +5 m; y 30 m alrededor de pistas y calles de rodaje |
| Frontera | A menos de `borderMarginM` de la frontera terrestre (OSM `admin_level=2`). **Propuesto: 100 m, pendiente de revisión** |
| Aislamiento | Solo se conserva la componente conexa mayor; el resto se informa en `report/stats.json` |

Las vías de **servicio** (`service`) se conservan con `class = service` para que el futuro generador las penalice.

Fuera del grafo y sin excluir (solo informado en `report/stats.json → review`): el recinto del puerto de mercancías y calles de dique, porque OSM no dice que su acceso esté restringido.

## Formato (`codec.ts`)
`public/data/melilla/graph.json`: `meta`, `n` (nodos lat,lon ×1e5), `e` (7 enteros por arista: from, to, longitud en dm, clase, superficie, iluminación, flags), `w` (id de la vía OSM), `g` (geometría intermedia en deltas). Códigos de clase/superficie/iluminación en `meta.classes/surfaces/lit`. **Sin desnivel**: OSM casi no lo trae.

## Reproducir
```bash
node src/modules/routes/graph/cli.mjs            # usa la caché local (.cache/, no se versiona) y descarga lo que falte
node src/modules/routes/graph/cli.mjs --offline  # falla si falta algo en la caché
node src/modules/routes/graph/cli.mjs --margin=100 --buffer=5 --dry
```
Requiere Node 22.18+. La API de OSM es de uso ligero: las peticiones van espaciadas 2 s y la caché evita repetirlas. Con la misma caché, el resultado es idéntico byte a byte (lo comprueba `tests/routesGraph.test.ts`).

## Informes
- `report/stats.json`: kilómetros antes y después de cada exclusión, sensibilidad del margen fronterizo y del margen de recintos, zonas y componentes aisladas.
- `report/exclusions.svg`: mapa de lo conservado y lo excluido.
- `data/exclusions.json`: polígonos y líneas usados (los tests comprueban el grafo contra ellos).
