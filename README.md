# YEMEL GYM — entrenador personal para iPhone

PWA **gratis, local-first, sin cuentas ni servidor**. React 19 + TypeScript + Vite + Tailwind v4 + Framer Motion + IndexedDB. Funciona sin conexión una vez instalada. Todos los datos viven en el dispositivo.

## Diseño
Fondo azul-gris oscuro, **naranja `#FF6A1F`** como acento (texto oscuro sobre naranja), blanco para el contenido, tipografía del sistema. Tokens en `src/index.css`.

## Apartados
`Inicio · Entrenar · Policía · Perfil`

- **Inicio**: entrenamiento de hoy, **Empezar ahora** (gimnasio, correr, bici, andar con GPS), **Apuntar a mano**, **Siguientes pasos**, agua, cronómetro, semana y check-in de recuperación. Recordatorio de copia de seguridad.
- **Entrenar**: Hoy · Rutinas (con importación de ChatGPT) · Ejercicios (biblioteca con animaciones) · Combate (MMA, BJJ, boxeo, kickboxing, wrestling).
- **Policía**: programa de Policía Nacional (BOE-A-2025-16610, Anexo II): las 3 pruebas con baremo oficial, cronómetro, series, simulacro, fases, **Correr con GPS** (libre, 1.000 m, ruta guardada) y **Rutas de carrera en Melilla**.
- **Perfil**: ficha, entrenos, **semanas seguidas**, **trofeos**, calendario del mes, Progreso, Hábitos y recuperación (con notas de salud), **Apple Salud / Watch**, Estoicismo, copias de seguridad y ajustes.

## Rutas de carrera (módulo `src/modules/routes`)
- `graph/`: grafo local de calles de Melilla construido desde la API de OpenStreetMap (ODbL, © OpenStreetMap contributors). Excluye recintos militares, aeropuerto, puerto, margen de 100 m de la frontera, accesos restringidos y aparcamientos. Ver `graph/README.md`.
- `generator/`: circuitos e ida y vuelta por distancia y preferencias. Ver `generator/README.md`.
- `screens/` y `run/`: mapa (Leaflet + teselas OSM, sin descargas masivas), rutas guardadas y carrera con GPS (la ubicación solo se usa mientras corres; no se guarda el recorrido).
- **Nada está verificado ni es «seguro»**: las rutas deben recorrerse antes. Las marca como validadas solo el usuario.
- El grafo se regenera cada mes con `.github/workflows/update-map.yml`, que abre un PR para **revisar** antes de publicar.

## Apple Salud
Un Atajo de iOS copia entrenos y peso al portapapeles y se pegan en Perfil → Apple Salud / Watch (formato y pasos dentro de la app; lector en `src/shared/services/healthImport.ts`). Una web no puede leer HealthKit directamente.

## Arquitectura
Módulos independientes (`gym`, `combat`, `philosophy` no se importan entre sí; lo comprueba `tests/architecture.test.ts`). `shared` contiene perfil, recuperación, copia de seguridad y utilidades. Copia de seguridad: cada módulo se registra en `shared/lib/backupRegistry.ts`.

## Desarrollo
```bash
npm install
npm run dev      # servidor local
npm test         # vitest
npm run build    # tsc + build de producción con service worker
node src/modules/routes/graph/cli.mjs   # regenerar el grafo de Melilla
```

## Instalar en el iPhone
Desplegada en GitHub Pages (`.github/workflows/pages.yml`, al hacer push a `main`). En **Safari**: Compartir → **Añadir a pantalla de inicio**.

## Limitaciones (iOS)
- Los avisos del temporizador no suenan con la app en segundo plano o la pantalla bloqueada; el GPS puede cortarse si iOS bloquea la pantalla.
- Safari no tiene `navigator.vibrate`.
- Los datos están en el dispositivo: **haz copias de seguridad** (la app las recuerda cada 14 días).
- Sin desnivel en las rutas (OSM casi no lo trae).
