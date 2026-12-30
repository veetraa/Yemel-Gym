# Generador de rutas (Fase 2)

Calcula circuitos y rutas de ida y vuelta sobre `public/data/melilla/graph.json`. Puro y determinista (misma semilla, mismo resultado). Sin interfaz ni catálogo todavía.

> Una ruta generada **no está verificada ni es segura**: cumple distancia y preferencias sobre datos de OpenStreetMap. Cada ruta lleva `status: 'unverified'` y debe validarse sobre el terreno.

## Uso
```ts
const net = buildNetwork(graph)
const r = generateRoutes(net, { start: [lat, lon], targetKm: 5, shape: 'loop', prefs: { preferLit: true }, seed: 1 })
// r.ok ? r.routes[] : r.reason ('start-too-far' | 'no-route')
```
Cada `Route` trae nodos, aristas con sentido, coordenadas, distancia y estadísticas (superficie, iluminación, % servicio, % peatonal, % repetido, giros).

## Método
- **Coste por arista** = metros × factor. `avoidService`: servicio ×1,7, pista ×1,8, vía principal ×1,35, peatonal ×0,92. `preferPaved`: sin pavimentar o pista ×2. `preferLit`: iluminación `no` ×1,6. Lo desconocido no se penaliza.
- **Circuito:** triángulo salida → V1 → V2 → salida con vértices a distancia r en rumbos distintos; cada tramo es un camino de coste mínimo y los tramos ya usados cuestan más. r se reescala (hasta 6 veces) hasta caer en la tolerancia (±8 %). Se descartan los que repiten más del 25 %.
- **Ida y vuelta:** camino de coste mínimo de ≈ distancia/2 y regreso por el mismo camino.
- Se ordenan por coste por km, repetición y giros; se eliminan las que comparten más del 60 % de tramos.
- La salida debe estar a menos de 300 m de la red.

## Límites
- La superficie es «desconocida» en gran parte del grafo: los % de pavimentado son un mínimo.
- Sin desnivel.
- Un circuito de 8 km tarda unos 250 ms en un portátil; en iPhone habrá que medirlo.
