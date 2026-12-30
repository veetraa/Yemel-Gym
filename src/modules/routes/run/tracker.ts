/**
 * Seguimiento de una carrera a partir de lecturas GPS. Puro: no toca el GPS ni guarda nada.
 * Filtra lecturas poco precisas, saltos imposibles y ruido parado. La distancia por GPS es aproximada.
 */
import { distM, distToPolylineM, type LL } from '../graph/geo.ts'

export interface Fix { lat: number; lon: number; /** precisión horizontal en metros */ acc: number; ts: number }
export interface TrackerOptions {
  /** se ignoran lecturas con precisión peor que esto (m) */
  maxAccM?: number
  /** velocidad máxima creíble (m/s): 12 ≈ 43 km/h */
  maxSpeed?: number
  /** ruta a seguir (opcional) */
  route?: LL[]
  /** parar automáticamente al llegar a esta distancia (m) */
  stopAtM?: number
}
export interface Split { km: number; ms: number }
export interface TrackState {
  distanceM: number
  /** tiempo en movimiento (ms): entre lecturas aceptadas */
  movingMs: number
  /** ritmo medio (s/km) o undefined si aún no hay base */
  paceSecKm?: number
  /** ritmo de los últimos ~200 m (s/km) */
  recentPaceSecKm?: number
  splits: Split[]
  accepted: number
  rejected: number
  lastAccM?: number
  /** distancia a la ruta (m), si se sigue una */
  offRouteM?: number
  finished: boolean
  /** instante (ts) en que se alcanzó stopAtM, interpolado entre dos lecturas */
  finishedAtTs?: number
  trace: LL[]
}

export function createTracker(opt: TrackerOptions = {}) {
  const maxAcc = opt.maxAccM ?? 25, maxSpeed = opt.maxSpeed ?? 12
  let last: Fix | undefined, first: Fix | undefined
  const recent: { d: number; ts: number }[] = []
  const st: TrackState = { distanceM: 0, movingMs: 0, splits: [], accepted: 0, rejected: 0, finished: false, trace: [] }
  let splitStartMs = 0, nextKm = 1

  const state = (): TrackState => ({ ...st, splits: [...st.splits], trace: [...st.trace] })

  function push(f: Fix): TrackState {
    if (st.finished) return state()
    st.lastAccM = f.acc
    if (!(f.acc <= maxAcc) || !Number.isFinite(f.lat) || !Number.isFinite(f.lon)) { st.rejected++; return state() }
    const p: LL = [f.lat, f.lon]
    if (!last) { last = first = f; st.accepted++; st.trace.push(p); return state() }
    const dt = (f.ts - last.ts) / 1000
    if (dt <= 0) { st.rejected++; return state() }
    const d = distM([last.lat, last.lon], p)
    // ruido parado: movimiento menor que la imprecisión de ambas lecturas
    if (d < Math.max(3, Math.min(f.acc, last.acc) * 0.6)) { st.rejected++; return state() }
    if (d / dt > maxSpeed) { st.rejected++; return state() }
    let dEff = d
    if (opt.stopAtM !== undefined && st.distanceM + d >= opt.stopAtM) {
      // se corta exactamente en la meta: el instante se interpola linealmente
      const frac = (opt.stopAtM - st.distanceM) / d
      dEff = opt.stopAtM - st.distanceM
      st.finished = true; st.finishedAtTs = last.ts + frac * (f.ts - last.ts)
      st.movingMs += frac * (f.ts - last.ts)
    } else st.movingMs += f.ts - last.ts
    st.distanceM += dEff; st.accepted++; st.trace.push(p); last = f
    recent.push({ d: st.distanceM, ts: st.movingMs }); while (recent.length > 2 && st.distanceM - recent[0].d > 220) recent.shift()
    while (st.distanceM >= nextKm * 1000) { st.splits.push({ km: nextKm, ms: st.movingMs - splitStartMs }); splitStartMs = st.movingMs; nextKm++ }
    st.paceSecKm = st.distanceM >= 50 ? st.movingMs / 1000 / (st.distanceM / 1000) : undefined
    const a = recent[0], b = recent[recent.length - 1]
    st.recentPaceSecKm = b.d - a.d >= 100 ? (b.ts - a.ts) / 1000 / ((b.d - a.d) / 1000) : undefined
    if (opt.route) st.offRouteM = distToPolylineM(p, opt.route)
    void first
    return state()
  }
  return { push, state }
}

export const formatPace = (secKm?: number) => {
  if (!secKm || !Number.isFinite(secKm) || secKm > 3600) return '–'
  const s = Math.round(secKm); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
export const formatClock = (ms: number) => {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60)
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`
}
