/** PROGRAMA A — Policía Nacional 2027: marcas oficiales, lo que falta y fases. */
import { StopwatchSheet } from '../components/Stopwatch'
import { IntervalSheet, PullupSheet } from '../components/Tools'
import { useState } from 'react'
import { Icon } from '../../../shared/components/Icon'
import { Button, Header, Label, Ring, Row, Sheet } from '../../../shared/components/ui'
import { Seg, TextInput } from '../../../shared/components/fields'
import { dateKey, formatDateShort } from '../../../shared/lib/utils'
import { useNav } from '../../../nav'
import { PHASES, POLICE_SOURCE, formatMark, markForPoints, parseMark, pointsFor, testById } from '../data/police'
import { phaseProgress, summarize, weeksToExam } from '../services/policeService'
import { useCoach } from '../store'
import type { PoliceTest } from '../types'

export function PoliceProgram() {
  const { pop } = useNav()
  return (
    <div className="h-full flex flex-col">
      <Header title="Policía Nacional" onBack={pop} />
      <PoliceBody />
    </div>
  )
}

export function PoliceBody() {
  const { push } = useNav()
  const c = useCoach()
  const { police, marks } = c
  const s = summarize(marks, police)
  const pp = phaseProgress(police)
  const toExam = weeksToExam(police)
  const [add, setAdd] = useState<PoliceTest | null>(null)
  const [timer, setTimer] = useState<PoliceTest | null>(null)
  const [pull, setPull] = useState(false)
  const [series, setSeries] = useState<string | null>(null)
  const [sim, setSim] = useState<PoliceTest[]>([])
  const open = (t: PoliceTest) => (t === 'pullups' ? setPull(true) : setTimer(t))
  const launch = (t: PoliceTest) => { setSim([]); open(t) }
  const nextSim = () => setSim((q) => { const r = q.slice(1); if (r[0]) setTimeout(() => open(r[0]), 350); return r })
  const startSim = () => { const q: PoliceTest[] = ['agility', 'pullups', 'run1000']; setSim(q); open(q[0]) }
  const SERIES_OF: Record<PoliceTest, string> = { run1000: 'run', agility: 'agility', pullups: 'pull' }
  const [more, setMore] = useState<'phases' | 'settings' | 'history' | null>(null)
  const [confirm, setConfirm] = useState(false)
  const toggle = (k: 'phases' | 'settings' | 'history') => setMore(more === k ? null : k)

  const verdict = s.average === undefined ? `Mide las ${3 - s.measured} prueba${3 - s.measured === 1 ? '' : 's'} que faltan` : s.passing ? 'Hoy aprobarías' : s.eliminatedBy.length ? 'Hoy suspenderías' : 'Aún no llegas al 5'

  return (
    <div className="scroll flex-1 px-5 pb-10">
      {/* 1. ¿Cómo voy? */}
      <div className="mt-3 bg-s1 rounded-[22px] p-5 flex items-center gap-5">
        <Ring value={(s.average ?? 0) / 10} size={96} stroke={9}>
          <div className="num display text-[28px] leading-none">{s.average !== undefined ? s.average.toFixed(1).replace('.', ',') : '–'}</div>
        </Ring>
        <div className="min-w-0">
          <div className={`display-b text-[22px] ${s.passing === false ? 'text-danger' : s.passing ? 'text-glow' : ''}`}>{verdict}</div>
          <div className="text-[13px] text-mute mt-1">Nota media. Necesitas un 5.</div>
        </div>
      </div>

      {/* Hoy */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button onClick={() => setSeries(SERIES_OF[s.priority ?? 'run1000'])} className="text-left bg-s1 rounded-[22px] p-4 active:bg-s2">
          <Label className="!text-[10px]">Entrenar hoy</Label>
          <div className="display-b text-[22px] mt-2 leading-[1.05]">Series de {testById(s.priority ?? 'run1000').short.toLowerCase()}</div>
          <div className="text-[12px] text-mute mt-1">Con pitidos. Se guarda solo.</div>
        </button>
        <button onClick={startSim} className="text-left bg-s1 rounded-[22px] p-4 active:bg-s2">
          <Label className="!text-[10px]">Simulacro</Label>
          <div className="display-b text-[22px] mt-2 leading-[1.05]">Las 3 pruebas</div>
          <div className="text-[12px] text-mute mt-1">Una detrás de otra. Se guardan solas.</div>
        </button>
      </div>

      {/* 2. Las 3 pruebas */}
      <div className="mt-4 space-y-3">
        {s.tests.map((t) => {
          const def = testById(t.test)
          return (
            <div key={t.test} className="bg-s1 rounded-[22px] p-4">
              <div className="flex items-center justify-between">
                <div className="font-bold text-[17px]">{def.short}</div>
                <div className={`num text-[15px] font-semibold ${t.eliminated ? 'text-danger' : 'text-mute'}`}>{t.points ?? '–'} / 10 puntos</div>
              </div>
              <div className="mt-3 h-2 rounded-full bg-white/10 overflow-hidden"><div className={`h-full rounded-full ${t.eliminated ? 'bg-danger' : 'bg-glow'}`} style={{ width: `${Math.max(3, t.pct * 100)}%` }} /></div>
              <div className="grid grid-cols-3 gap-2 mt-3 text-[13px]">
                <div><div className="text-dim text-[11.5px]">Tu marca</div><div className="font-semibold">{t.mark ? formatMark(t.test, t.mark.value) : '–'}{t.mark?.approx ? '*' : ''}</div></div>
                <div><div className="text-dim text-[11.5px]">Mínimo</div><div className="font-semibold">{formatMark(t.test, markForPoints(t.test, 1))}</div></div>
                <div><div className="text-dim text-[11.5px]">Tu meta</div><div className="font-semibold text-glow">{t.targetMark}</div></div>
              </div>
              <div className="flex gap-2 mt-3">
                <Button size="sm" className="flex-1" onClick={() => launch(t.test)}>{t.test === 'pullups' ? 'Contar' : 'Cronometrar'}</Button>
                <Button size="sm" variant="secondary" className="flex-1" onClick={() => setAdd(t.test)}>Anotar marca</Button>
              </div>
            </div>
          )
        })}
        {s.tests.some((t) => t.mark?.approx) && <p className="text-[12px] text-dim px-1">* Marca aproximada. Mídela con las reglas oficiales.</p>}
      </div>

      {/* 3. Fase actual */}
      <div className="mt-5 bg-s1 rounded-[22px] p-4">
        <Label>Fase {pp.phase.n} de 5</Label>
        <div className="display-b text-[22px] mt-1">{pp.phase.name}</div>
        <p className="text-[14px] text-mute mt-1 leading-snug">{pp.phase.goal}</p>
        <div className="text-[12.5px] text-dim mt-2">{police.startDate ? `Semana ${pp.week + 1}` : 'Pon tu fecha de inicio en Ajustes'}{toExam !== undefined ? ` · ${toExam} semanas al examen` : ''}</div>
        {police.phase < 5 && <Button size="sm" variant="secondary" className="mt-3" onClick={() => setConfirm(true)}>Pasar a la siguiente fase</Button>}
      </div>

      <Row onClick={() => push({ name: 'routes.run' })}><Icon name="play" size={20} className="text-glow" /><span className="flex-1 font-semibold py-1">Correr con GPS</span><Icon name="chev" size={16} className="text-dim" /></Row>
      <Row onClick={() => push({ name: 'routes.home' })}><Icon name="bolt" size={20} className="text-glow" /><span className="flex-1 font-semibold py-1">Rutas de carrera en Melilla</span><Icon name="chev" size={16} className="text-dim" /></Row>

      {/* Más (todo plegado) */}
      <div className="mt-5 border-t border-line">
        {([['phases', 'Ver todas las fases'], ['settings', 'Ajustes'], ['history', 'Marcas anteriores']] as const).map(([k, label]) => (
          <div key={k} className="border-b border-line">
            <button onClick={() => toggle(k)} className="w-full h-14 flex items-center justify-between text-left font-semibold">{label}<Icon name={more === k ? 'up' : 'down'} size={16} className="text-dim" /></button>
            {more === k && k === 'phases' && (
              <div className="pb-4 space-y-3">
                {PHASES.map((p) => (
                  <div key={p.n} className={`text-[14px] leading-snug ${p.n === police.phase ? '' : 'text-mute'}`}>
                    <b>{p.n}. {p.name}</b> <span className="text-dim">· {p.weeks[0]}-{p.weeks[1]} semanas</span>
                    <div className="text-[13px] mt-0.5">Para avanzar: {p.exit.join('; ')}.</div>
                  </div>
                ))}
              </div>
            )}
            {more === k && k === 'settings' && (
              <div className="pb-4 space-y-3">
                <TextInput label="Inicio del programa" type="date" value={police.startDate ?? ''} onChange={(v) => c.updatePolice({ startDate: v || undefined })} />
                <TextInput label="Fecha del examen (si la sabes)" type="date" value={police.examDate ?? ''} onChange={(v) => c.updatePolice({ examDate: v || undefined })} />
                <div><div className="text-[13px] text-mute mb-2 font-medium">Puntos que quieres en cada prueba</div>
                  <Seg<number> value={police.targetPoints} onChange={(v) => c.updatePolice({ targetPoints: v })} options={[5, 6, 7, 8].map((n) => ({ v: n, l: `${n}` }))} /></div>
                <p className="text-[12px] text-dim">Marcas de la convocatoria 2025 (<a className="underline text-white" href={POLICE_SOURCE.url} target="_blank" rel="noopener">BOE</a>). Revísalas cuando salga la de 2027.</p>
              </div>
            )}
            {more === k && k === 'history' && (
              <div className="pb-3">
                {marks.length === 0 && <p className="text-mute text-[14px] pb-2">Aún no hay marcas.</p>}
                {[...marks].sort((a, b) => b.ts - a.ts).map((m) => (
                  <Row key={m.id}><div className="flex-1 text-[14px]"><b>{testById(m.test).short}: {formatMark(m.test, m.value)}</b><span className="text-mute"> · {pointsFor(m.test, m.value)} pts · {formatDateShort(m.ts)}</span></div>
                    <button onClick={() => c.deleteMark(m.id)} aria-label="Borrar marca" className="w-10 h-10 grid place-items-center text-dim active:text-danger"><Icon name="trash" size={17} /></button></Row>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <MarkSheet test={add} onClose={() => setAdd(null)} />
      <StopwatchSheet open={timer !== null} test={timer ?? undefined} onClose={() => setTimer(null)} onSaved={sim.length ? nextSim : undefined} />
      <PullupSheet open={pull} onClose={() => setPull(false)} onSaved={sim.length ? nextSim : undefined} />
      <IntervalSheet open={series !== null} initial={series ?? 'run'} onClose={() => setSeries(null)} />
      <Sheet open={confirm} onClose={() => setConfirm(false)} title={`¿Pasar a la fase ${police.phase + 1}?`}>
        <p className="text-mute leading-relaxed">Solo si ya cumples lo de esta fase.</p>
        <div className="mt-5 flex gap-2"><Button variant="secondary" className="flex-1" onClick={() => setConfirm(false)}>Todavía no</Button><Button className="flex-1" onClick={() => { c.updatePolice({ phase: police.phase + 1 }); setConfirm(false) }}>Sí</Button></div>
      </Sheet>
    </div>
  )
}

function MarkSheet({ test, onClose }: { test: PoliceTest | null; onClose: () => void }) {
  const { addMark } = useCoach()
  const [raw, setRaw] = useState('')
  const [approx, setApprox] = useState(false)
  const def = test ? testById(test) : undefined
  const v = test ? parseMark(test, raw) : undefined
  const close = () => { setRaw(''); setApprox(false); onClose() }
  return (
    <Sheet open={test !== null} onClose={close} title={def?.name}>
      {def && test && (
        <div className="space-y-4">
          <TextInput label={test === 'run1000' ? 'Tiempo (m:ss, ej. 4:25)' : test === 'agility' ? 'Tiempo (segundos, ej. 10,8)' : 'Repeticiones válidas'} value={raw} onChange={setRaw} placeholder={test === 'run1000' ? '4:25' : test === 'agility' ? '10,8' : '5'} />
          {v !== undefined && <div className="text-[14px]">{formatMark(test, v)} → <b>{pointsFor(test, v)} puntos</b>{pointsFor(test, v) === 0 ? <span className="text-danger"> (elimina)</span> : null}</div>}
          <label className="flex items-center gap-3 text-[14px]"><input type="checkbox" className="w-5 h-5 accent-white" checked={approx} onChange={(e) => setApprox(e.target.checked)} />Marca aproximada</label>
          <Button className="w-full" disabled={v === undefined} onClick={() => { addMark({ test, value: v!, approx: approx || undefined, ts: new Date(`${dateKey()}T12:00:00`).getTime() }); close() }}>GUARDAR MARCA</Button>
        </div>
      )}
    </Sheet>
  )
}
