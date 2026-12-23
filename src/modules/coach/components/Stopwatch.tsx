import { useEffect, useState } from 'react'
import { Button, Sheet } from '../../../shared/components/ui'
import { haptic } from '../../../shared/lib/utils'
import { useCoach } from '../store'
import { formatMark, pointsFor, testById } from '../data/police'
import type { PoliceTest } from '../types'

const KEY = 'yemel-stopwatch'
interface SW { startedAt?: number; base: number; laps: number[] }
const load = (): SW => { try { return { base: 0, laps: [], ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return { base: 0, laps: [] } } }

/** Cronómetro que sigue contando con la pantalla bloqueada (usa marcas de tiempo, no intervalos). */
export function useStopwatch() {
  const [sw, setSw] = useState<SW>(load)
  const [now, setNow] = useState(Date.now())
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(sw)) }, [sw])
  useEffect(() => {
    if (sw.startedAt === undefined) return
    const id = setInterval(() => setNow(Date.now()), 50)
    return () => clearInterval(id)
  }, [sw.startedAt])
  const ms = sw.base + (sw.startedAt !== undefined ? now - sw.startedAt : 0)
  return {
    ms, running: sw.startedAt !== undefined, laps: sw.laps,
    start: () => { haptic(15); setNow(Date.now()); setSw((s) => ({ ...s, startedAt: Date.now() })) },
    stop: () => { haptic(25); setSw((s) => s.startedAt === undefined ? s : { ...s, base: s.base + Date.now() - s.startedAt, startedAt: undefined }) },
    lap: () => { haptic(10); setSw((s) => s.startedAt === undefined ? s : { ...s, laps: [...s.laps, s.base + Date.now() - s.startedAt] }) },
    reset: () => setSw({ base: 0, laps: [] }),
  }
}

export function fmtClock(ms: number) {
  const cs = Math.floor(ms / 10) % 100, s = Math.floor(ms / 1000) % 60, m = Math.floor(ms / 60000)
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

/** Hoja de cronómetro. Con `test`, al parar ofrece guardar la marca con un toque. */
export function StopwatchSheet({ open, test, onClose, onSaved }: { open: boolean; test?: PoliceTest; onClose: () => void; onSaved?: () => void }) {
  const sw = useStopwatch()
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
