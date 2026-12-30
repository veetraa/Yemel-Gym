/** Rutas guardadas por el usuario (solo en este dispositivo). "Validada" lo marca él tras recorrerla: nunca se infiere. */
import type { LL } from './graph/geo.ts'

export interface SavedRoute {
  id: string
  name: string
  createdAt: number
  km: number
  shape: 'loop' | 'out-and-back'
  coords: LL[]
  /** pendiente = sin recorrer; validated = el usuario la recorrió y la da por buena */
  status: 'pending' | 'validated'
  validatedAt?: number
}
const KEY = 'yemel-routes-saved'
type Store = Pick<Storage, 'getItem' | 'setItem'>

export function loadSaved(s: Store): SavedRoute[] {
  try {
    const v = JSON.parse(s.getItem(KEY) ?? '[]')
    if (!Array.isArray(v)) return []
    return v.filter((r): r is SavedRoute => r && typeof r.id === 'string' && Array.isArray(r.coords) && r.coords.length > 1 && typeof r.km === 'number')
      .map((r) => ({ ...r, name: String(r.name ?? 'Ruta').slice(0, 60), status: r.status === 'validated' ? 'validated' : 'pending' }))
  } catch { return [] }
}
const save = (s: Store, list: SavedRoute[]) => { s.setItem(KEY, JSON.stringify(list)); return list }
export const addSaved = (s: Store, r: SavedRoute) => save(s, [r, ...loadSaved(s).filter((x) => x.id !== r.id)])
export const removeSaved = (s: Store, id: string) => save(s, loadSaved(s).filter((x) => x.id !== id))
export const setValidated = (s: Store, id: string, ok: boolean, now = Date.now()) =>
  save(s, loadSaved(s).map((r) => (r.id === id ? { ...r, status: ok ? 'validated' : 'pending', validatedAt: ok ? now : undefined } : r)))
export const renameSaved = (s: Store, id: string, name: string) => save(s, loadSaved(s).map((r) => (r.id === id ? { ...r, name: name.trim().slice(0, 60) || r.name } : r)))
