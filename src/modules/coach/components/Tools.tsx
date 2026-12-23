import { useEffect, useRef, useState } from 'react'
import { Button, Sheet } from '../../../shared/components/ui'
import { beep, unlockAudio } from '../../../shared/lib/audio'
import { haptic } from '../../../shared/lib/utils'
import { useStore } from '../../../store'
import { useCoach } from '../store'
import { formatMark, pointsFor } from '../data/police'
import { fmtClock } from './Stopwatch'
import { keepGoing, requestClose } from '../services/intervalGuard'

/** Contador de dominadas: un toque grande por repetición válida. */
export function PullupSheet({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved?: () => void }) {
  const { addMark } = useCoach()
  const [n, setN] = useState(0)
  const done = () => { setN(0); onClose() }
  return (
    <Sheet open={open} onClose={done} title="Dominadas">
      <div className="space-y-4 pb-3">
        <button onClick={() => { haptic(20); setN((v) => v + 1) }} className="w-full rounded-[28px] bg-s2 active:bg-s3 py-10 text-center select-none">
          <div className="display text-[96px] leading-none tabular-nums">{n}</div>
          <div className="text-mute text-[14px] mt-2">Toca en cada repetición válida</div>
        </button>
        <div className="flex gap-2"><Button variant="secondary" className="flex-1" disabled={n === 0} onClick={() => setN((v) => Math.max(0, v - 1))}>−1</Button><Button variant="secondary" className="flex-1" disabled={n === 0} onClick={() => setN(0)}>Reiniciar</Button></div>
        <Button className="w-full" onClick={() => { addMark({ test: 'pullups', value: n }); setN(0); onClose(); onSaved?.() }}>GUARDAR · {formatMark('pullups', n)} = {pointsFor('pullups', n)} pts</Button>
      </div>
    </Sheet>
  )
}

interface Preset { id: string; name: string; work: number; rest: number; rounds: number }
export const PRESETS: Preset[] = [
  { id: 'run', name: 'Series de carrera', work: 60, rest: 90, rounds: 6 },
  { id: 'agility', name: 'Agilidad', work: 15, rest: 60, rounds: 8 },
  { id: 'pull', name: 'Dominadas', work: 30, rest: 90, rounds: 6 },
]

/** Temporizador de series (trabajo/descanso) con pitidos. Al terminar guarda la sesión con un toque de esfuerzo. */
export function IntervalSheet({ open, onClose, initial = 'run' }: { open: boolean; onClose: () => void; initial?: string }) {
  const { addActivity, showToast } = useStore()
  const [p, setP] = useState<Preset>(PRESETS.find((x) => x.id === initial) ?? PRESETS[0])
  const [t0, setT0] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now())
  const [finished, setFinished] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const last = useRef('')
  useEffect(() => { setP(PRESETS.find((x) => x.id === initial) ?? PRESETS[0]) }, [initial])
  useEffect(() => { if (t0 === null) return; const id = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(id) }, [t0])
  useEffect(() => {
    if (!open || t0 === null) return
    let lock: WakeLockSentinel | null = null
    navigator.wakeLock?.request('screen').then((l) => { lock = l }).catch(() => {})
    return () => { void lock?.release() }
  }, [open, t0])
  const cycle = p.work + p.rest
  const el = t0 === null ? 0 : Math.floor((now - t0) / 1000)
  const total = p.rounds * cycle - p.rest
  const over = t0 !== null && el >= total
  const round = Math.min(p.rounds, Math.floor(el / cycle) + 1)
  const inCycle = el % cycle
  const working = inCycle < p.work
  const left = over ? 0 : working ? p.work - inCycle : cycle - inCycle
  useEffect(() => {
    if (t0 === null) return
    const k = over ? 'end' : `${round}-${working}`
    if (k !== last.current) { last.current = k; beep(over ? 3 : working ? 2 : 1); haptic(30); if (over) setFinished(true) }
  }, [t0, over, round, working])
  const reset = () => { setT0(null); setFinished(false); setConfirming(false); last.current = '' }
  const close = () => { reset(); onClose() }
  // Tocar el fondo o deslizar no descarta una sesión empezada: pide confirmación
  const askClose = () => { const r = requestClose({ started: t0 !== null, confirming }); if (r.closed) close(); else setConfirming(r.state.confirming) }
  const log = (rpe: number) => {
    addActivity({ ts: Date.now(), sport: `Policía · ${p.name}`, minutes: Math.max(1, Math.round(total / 60)), rpe, kind: 'other' })
    showToast('Sesión guardada'); close()
  }
  const step = (k: 'work' | 'rest' | 'rounds', d: number) => setP((x) => ({ ...x, [k]: Math.max(k === 'rounds' ? 1 : 5, x[k] + d * (k === 'rounds' ? 1 : 5)) }))
  return (
    <Sheet open={open} onClose={askClose} title="Series">
      <div className="space-y-4 pb-3">
        {confirming && (
          <div className="bg-s2 rounded-2xl p-4">
            <div className="font-semibold text-[15px]">¿Salir sin guardar?</div>
            <p className="text-[13.5px] text-mute mt-1">La sesión se descartará.</p>
            <div className="flex gap-2 mt-3"><Button className="flex-1" onClick={() => setConfirming(keepGoing({ started: true, confirming }).confirming)}>Seguir</Button><Button variant="secondary" className="flex-1" onClick={close}>Descartar</Button></div>
          </div>
        )}
        {t0 === null ? (
          <>
            <div className="flex gap-2">{PRESETS.map((x) => <button key={x.id} onClick={() => setP(x)} className={`flex-1 h-10 rounded-xl text-[13px] font-semibold ${p.id === x.id ? 'bg-white text-black' : 'bg-s2'}`}>{x.name.replace('Series de ', '')}</button>)}</div>
            {(['work', 'rest', 'rounds'] as const).map((k) => (
              <div key={k} className="flex items-center justify-between bg-s2 rounded-2xl px-4 h-14">
                <span className="text-[15px]">{k === 'work' ? 'Trabajo' : k === 'rest' ? 'Descanso' : 'Series'}</span>
                <span className="flex items-center gap-4"><button className="w-9 h-9 rounded-full bg-s3 text-[20px]" onClick={() => step(k, -1)}>−</button><span className="tabular-nums font-semibold w-14 text-center">{k === 'rounds' ? p[k] : `${p[k]} s`}</span><button className="w-9 h-9 rounded-full bg-s3 text-[20px]" onClick={() => step(k, 1)}>+</button></span>
              </div>
            ))}
            <Button className="w-full" onClick={() => { unlockAudio(); setNow(Date.now()); setT0(Date.now()) }}>EMPEZAR · {Math.round(total / 60)} min</Button>
          </>
        ) : finished ? (
          <>
            <div className="text-center display text-[34px]">¡Hecho!</div>
            <p className="text-center text-mute text-[14px]">¿Cómo fue el esfuerzo? Se guarda solo.</p>
            <div className="flex gap-2"><Button variant="secondary" className="flex-1" onClick={() => log(4)}>Fácil</Button><Button variant="secondary" className="flex-1" onClick={() => log(6)}>Normal</Button><Button variant="secondary" className="flex-1" onClick={() => log(8)}>Duro</Button></div>
          </>
        ) : (
          <>
            <div className="text-center text-mute text-[14px]">Serie {round} de {p.rounds}</div>
            <div className={`text-center display text-[88px] leading-none tabular-nums ${working ? 'text-glow' : ''}`}>{fmtClock(left * 1000).slice(0, -3)}</div>
            <div className="text-center display-b text-[26px]">{working ? 'TRABAJA' : 'Descansa'}</div>
            <Button variant="secondary" className="w-full" onClick={reset}>Parar</Button>
          </>
        )}
      </div>
    </Sheet>
  )
}
