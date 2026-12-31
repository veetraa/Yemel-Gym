/** Correr con GPS: libre, 1.000 m o siguiendo una ruta guardada. La ubicación solo se usa mientras esta pantalla está abierta y corriendo. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Seg } from '../../../shared/components/fields'
import { Button, Header, Label } from '../../../shared/components/ui'
import { useNav } from '../../../nav'
import { useStore } from '../../../store'
import { useCoach } from '../../coach/store'
import { loadSaved } from '../savedRoutes'
import { createTracker, formatClock, formatPace, type TrackState } from './tracker'

type Mode = 'free' | '1000' | 'route'
type Phase = 'ready' | 'searching' | 'running' | 'done'

export function RunScreen({ routeId, mode: initial, sport = 'Correr' }: { routeId?: string; mode?: 'free' | '1000'; sport?: 'Correr' | 'Andar' | 'Bici' }) {
  const { pop } = useNav()
  const { addActivity, showToast } = useStore()
  const coach = useCoach()
  const route = routeId ? loadSaved(localStorage).find((r) => r.id === routeId) : undefined
  const [mode, setMode] = useState<Mode>(route ? 'route' : initial ?? 'free')
  const [phase, setPhase] = useState<Phase>('ready')
  const [s, setS] = useState<TrackState | null>(null)
  const [wall, setWall] = useState(0)
  const [rpe, setRpe] = useState(5)
  const [err, setErr] = useState('')
  const [saved, setSaved] = useState(false)
  const tracker = useRef<ReturnType<typeof createTracker> | null>(null)
  const watch = useRef<number | null>(null)
  const lock = useRef<WakeLockSentinel | null>(null)
  const t0 = useRef(0)

  const stopWatch = useCallback(() => {
    if (watch.current !== null) { navigator.geolocation.clearWatch(watch.current); watch.current = null }
    void lock.current?.release().catch(() => {}); lock.current = null
  }, [])
  useEffect(() => stopWatch, [stopWatch]) // al salir de la pantalla, el GPS se apaga

  // reloj de pared mientras corre
  useEffect(() => { if (phase !== 'running') return; const i = setInterval(() => setWall(Date.now() - t0.current), 500); return () => clearInterval(i) }, [phase])
  // la pantalla bloqueada libera el wake lock: se pide de nuevo al volver
  useEffect(() => {
    const on = () => { if (document.visibilityState === 'visible' && (phase === 'running' || phase === 'searching') && 'wakeLock' in navigator) navigator.wakeLock.request('screen').then((l) => { lock.current = l }).catch(() => {}) }
    document.addEventListener('visibilitychange', on); return () => document.removeEventListener('visibilitychange', on)
  }, [phase])

  const start = () => {
    if (!navigator.geolocation) { setErr('Este navegador no da ubicación.'); return }
    setErr(''); setSaved(false)
    tracker.current = createTracker({ maxSpeed: sport === 'Bici' ? 20 : 12, stopAtM: mode === '1000' ? 1000 : undefined, route: mode === 'route' ? route?.coords : undefined })
    setS(tracker.current.state()); setPhase('searching'); t0.current = 0
    if ('wakeLock' in navigator) navigator.wakeLock.request('screen').then((l) => { lock.current = l }).catch(() => {})
    watch.current = navigator.geolocation.watchPosition(
      (p) => {
        const st = tracker.current!.push({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, ts: p.timestamp })
        setS(st)
        if (st.accepted > 0 && t0.current === 0) { t0.current = Date.now(); setPhase('running') }
        if (st.finished) { stopWatch(); setPhase('done'); navigator.vibrate?.([200, 100, 200]) }
      },
      (e) => { stopWatch(); setPhase('ready'); setErr(e.code === 1 ? 'Sin permiso de ubicación. Actívalo en Ajustes → Privacidad → Localización → Safari/Web.' : 'No consigo señal GPS. Sal a cielo abierto e inténtalo de nuevo.') },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 })
  }
  const finish = () => { stopWatch(); setPhase('done') }
  const reset = () => { setPhase('ready'); setS(null); setWall(0); setSaved(false) }

  const dist = s?.distanceM ?? 0
  const movingS = Math.round((s?.movingMs ?? 0) / 1000)
  const off = s?.offRouteM
  const save = () => {
    if (!s || dist < 50) return
    addActivity({ ts: Date.now(), sport, minutes: Math.max(1, Math.round(s.movingMs / 60000)), rpe, kind: 'other', distanceKm: Math.round(dist / 10) / 100, note: `${sport === 'Correr' ? 'Carrera' : sport} con GPS${mode === '1000' ? ' (1.000 m)' : route ? ` · ${route.name}` : ''}` })
    setSaved(true); showToast('Entreno guardado')
  }
  const saveMark = () => { coach.addMark({ test: 'run1000', value: movingS, approx: true, note: 'Medida con GPS (aproximada)' }); showToast('Marca guardada como aproximada') }

  return (
    <div className="h-full flex flex-col">
      <Header title={sport === 'Correr' ? 'Correr con GPS' : `${sport} con GPS`} onBack={() => { stopWatch(); pop() }} />
      <div className="scroll flex-1 px-6 pb-10">
        {phase === 'ready' && (
          <>
            <Seg value={mode} onChange={setMode} options={[{ v: 'free', l: 'Libre' }, ...(sport === 'Correr' ? [{ v: '1000' as Mode, l: '1.000 m' }] : []), ...(route ? [{ v: 'route' as Mode, l: 'Ruta' }] : [])]} />
            <p className="text-[14px] text-mute mt-3 leading-snug">{mode === '1000' ? 'Para solo al llegar a 1.000 m y te da el tiempo. Corre en un tramo recto y despejado.' : mode === 'route' && route ? `Sigues «${route.name}». Te aviso si te alejas más de 40 m.` : 'Mide distancia, tiempo y ritmo por kilómetro.'}</p>
            <div className="mt-4 bg-s1 rounded-2xl p-4 text-[13px] text-mute leading-snug space-y-1.5">
              <div>• La ubicación se usa <b>solo mientras corres</b> con esta pantalla abierta y se apaga al terminar.</div>
              <div>• No se guarda el recorrido ni se envía a ningún sitio.</div>
              <div>• Mantén la pantalla encendida: si iOS la bloquea, puede cortar el GPS.</div>
              <div>• El GPS es aproximado (unos metros). No sustituye a una medición oficial.</div>
            </div>
            {err && <div className="mt-3 bg-danger/15 text-danger rounded-2xl p-3 text-[14px]">{err}</div>}
            <Button className="w-full mt-5" onClick={start}>Empezar</Button>
          </>
        )}

        {(phase === 'searching' || phase === 'running') && (
          <>
            {phase === 'searching' ? (
              <div className="mt-8 text-center">
                <div className="display-b text-[26px]">Buscando GPS…</div>
                <div className="text-[14px] text-mute mt-2">{s?.lastAccM ? `Precisión ${Math.round(s.lastAccM)} m. Necesito menos de 25 m.` : 'Esperando la primera lectura.'}</div>
              </div>
            ) : (
              <>
                <div className="mt-4 text-center">
                  <Label>Tiempo</Label>
                  <div className="num display text-[64px] leading-none mt-1">{formatClock(mode === '1000' ? (s?.movingMs ?? 0) : wall)}</div>
                </div>
                <div className="grid grid-cols-2 gap-3 mt-6">
                  <div className="bg-s1 rounded-2xl p-4"><Label>Distancia</Label><div className="num display text-[34px] mt-1">{(dist / 1000).toFixed(2).replace('.', ',')}<span className="text-[15px] text-mute"> km</span></div></div>
                  <div className="bg-s1 rounded-2xl p-4"><Label>Ritmo</Label><div className="num display text-[34px] mt-1">{formatPace(s?.recentPaceSecKm ?? s?.paceSecKm)}<span className="text-[15px] text-mute"> /km</span></div></div>
                </div>
                {mode === '1000' && <div className="mt-3 h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-glow" style={{ width: `${Math.min(100, dist / 10)}%` }} /></div>}
                {mode === 'route' && off !== undefined && off > 40 && <div className="mt-3 bg-[#f5c451]/15 text-[#f5c451] rounded-2xl p-3 text-[14px] font-semibold">Te has alejado {Math.round(off)} m de la ruta.</div>}
                {(s?.lastAccM ?? 0) > 25 && <div className="mt-3 text-[13px] text-dim">Señal débil ({Math.round(s!.lastAccM!)} m): algunas lecturas se ignoran.</div>}
              </>
            )}
            <Button variant="secondary" className="w-full mt-6" onClick={phase === 'searching' ? () => { stopWatch(); reset() } : finish}>{phase === 'searching' ? 'Cancelar' : 'Terminar'}</Button>
          </>
        )}

        {phase === 'done' && s && (
          <>
            <div className="mt-4 text-center">
              <Label>{mode === '1000' && s.finished ? 'Tus 1.000 m' : `${sport === 'Correr' ? 'Carrera' : sport} terminad${sport === 'Bici' ? 'a' : 'o'}`}</Label>
              <div className="num display text-[64px] leading-none mt-1">{formatClock(s.movingMs)}</div>
              <div className="text-[15px] text-mute mt-2">{(dist / 1000).toFixed(2).replace('.', ',')} km · {formatPace(s.paceSecKm)} /km</div>
            </div>
            {mode === '1000' && !s.finished && <div className="mt-3 text-[13px] text-dim text-center">No llegaste a 1.000 m: no cuenta como marca.</div>}
            {s.splits.length > 0 && <div className="mt-4 bg-s1 rounded-2xl p-4 text-[14px] space-y-1">{s.splits.map((x) => <div key={x.km} className="flex justify-between"><span className="text-mute">Km {x.km}</span><span className="num font-semibold">{formatClock(x.ms)}</span></div>)}</div>}
            {dist >= 50 && !saved && (
              <>
                <div className="mt-4"><Label>¿Qué tal fue el esfuerzo? (1 suave · 10 máximo)</Label>
                  <div className="flex gap-1.5 mt-2 flex-wrap">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <button key={n} onClick={() => setRpe(n)} aria-pressed={rpe === n} className={`w-9 h-9 rounded-full text-[14px] font-semibold ${rpe === n ? 'bg-white text-black' : 'bg-s2 text-mute'}`}>{n}</button>)}</div></div>
                <Button className="w-full mt-4" onClick={save}>Guardar entreno</Button>
              </>
            )}
            {saved && <div className="mt-4 text-center text-glow font-semibold">Guardado en tus entrenos</div>}
            {mode === '1000' && s.finished && <Button variant="secondary" className="w-full mt-2" onClick={saveMark}>Guardar como marca de 1.000 m (aprox.)</Button>}
            <Button variant="ghost" className="w-full mt-2" onClick={reset}>Nueva carrera</Button>
          </>
        )}
      </div>
    </div>
  )
}
