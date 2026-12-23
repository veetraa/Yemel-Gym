import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Button, Sheet } from '../../../shared/components/ui'
import { haptic } from '../../../shared/lib/utils'
import { useCoach } from '../store'
import { formatMark, pointsFor, testById } from '../data/police'
import { createStopwatchStore, elapsedMs } from '../services/stopwatchStore'
import type { PoliceTest } from '../types'

const store = createStopwatchStore(localStorage)

/**
 * Cronómetro con clave propia ('free' o el id de una prueba). Todas las pantallas que usan la misma clave
 * comparten estado. `tickMs` > 0 solo re-renderiza el componente que lo usa; 0 = no refresca por tiempo.
 */
export function useStopwatch(key = 'free', tickMs = 50) {
  const sw = useSyncExternalStore(store.subscribe, () => store.get(key))
  const [, setTick] = useState(0)
  const running = sw.startedAt !== undefined
  useEffect(() => {
    if (!running || tickMs <= 0) return
    const id = setInterval(() => setTick((t) => t + 1), tickMs)
    return () => clearInterval(id)
  }, [running, tickMs])
  const ms = elapsedMs(sw, Date.now())
  return {
    ms, running, laps: sw.laps,
    start: () => { haptic(15); store.start(key) },
    stop: () => { haptic(25); store.stop(key) },
    lap: () => { haptic(10); store.lap(key) },
    reset: () => store.reset(key),
  }
}

/** Contenido de la tarjeta de Inicio. Es el único que se refresca con el tiempo, no toda la pantalla. */
export function StopwatchWidget() {
  const sw = useStopwatch('free', 250)
  return (
    <>
      <div className="display-b text-[26px] mt-3 tabular-nums">{fmtClock(sw.ms).slice(0, -3)}</div>
      <div className="text-[12px] text-mute mt-1">{sw.running ? 'En marcha' : 'Toca para abrir'}</div>
    </>
  )
}

export function fmtClock(ms: number) {
  const cs = Math.floor(ms / 10) % 100, s = Math.floor(ms / 1000) % 60, m = Math.floor(ms / 60000)
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

/** Hoja de cronómetro. Con `test`, al parar ofrece guardar la marca con un toque. */
export function StopwatchSheet({ open, test, onClose, onSaved }: { open: boolean; test?: PoliceTest; onClose: () => void; onSaved?: () => void }) {
  // La clave se fija al abrir (no cambia durante la animación de cierre)
  const keyRef = useRef('free')
  if (open) keyRef.current = test ?? 'free'
  const sw = useStopwatch(keyRef.current, open ? 50 : 0)
  const { addMark } = useCoach()
  const stopped = !sw.running && sw.ms > 0
  const value = test === 'run1000' ? Math.round(sw.ms / 1000) : Math.round(sw.ms / 100) / 10
  const save = () => { if (!test) return; addMark({ test, value }); sw.reset(); onClose(); onSaved?.() }
  return (
    <Sheet open={open} onClose={onClose} title={test ? testById(test).name : 'Cronómetro'}>
      <div className="space-y-5 pb-3">
        <div className="text-center display text-[56px] tabular-nums">{fmtClock(sw.ms)}</div>
        {sw.laps.length > 0 && <div className="text-[13px] text-mute space-y-0.5 max-h-24 overflow-auto">{sw.laps.map((l, i) => <div key={i} className="flex justify-between"><span>Vuelta {i + 1}</span><span className="tabular-nums">{fmtClock(l - (sw.laps[i - 1] ?? 0))}</span></div>)}</div>}
        <div className="flex gap-2">
          {sw.running
            ? <><Button variant="secondary" className="flex-1" onClick={sw.lap}>Vuelta</Button><Button className="flex-1" onClick={sw.stop}>PARAR</Button></>
            : <><Button variant="secondary" className="flex-1" disabled={sw.ms === 0} onClick={sw.reset}>Reiniciar</Button><Button className="flex-1" onClick={sw.start}>{stopped ? 'SEGUIR' : 'EMPEZAR'}</Button></>}
        </div>
        {test && stopped && (
          <div className="bg-s2 rounded-2xl p-4">
            <div className="text-[14px]">{formatMark(test, value)} → <b>{pointsFor(test, value)} puntos</b></div>
            <Button className="w-full mt-3" onClick={save}>GUARDAR MARCA</Button>
          </div>
        )}
      </div>
    </Sheet>
  )
}
