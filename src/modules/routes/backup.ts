/** Las rutas guardadas viajan en la copia de seguridad (se registra al arrancar la app, aunque no se abra el mapa). */
import { registerBackup } from '../../shared/lib/backupRegistry'
import { loadSaved, type SavedRoute } from './savedRoutes'

const KEY = 'yemel-routes-saved'
export const mergeSaved = (cur: SavedRoute[], inc: unknown, mode: 'merge' | 'replace'): SavedRoute[] => {
  if (!Array.isArray(inc)) return cur // sin el campo o inválido: no se toca lo actual
  const ok = loadSaved({ getItem: () => JSON.stringify(inc), setItem: () => {} })
  return mode === 'replace' ? ok : [...ok, ...cur.filter((c) => !ok.some((x) => x.id === c.id))]
}
export function registerRoutesBackup() {
  return registerBackup({
    key: 'savedRoutes',
    export: () => loadSaved(localStorage),
    import: (data, mode) => { localStorage.setItem(KEY, JSON.stringify(mergeSaved(loadSaved(localStorage), data, mode))) },
    reset: () => { localStorage.removeItem(KEY) },
  })
}
