/** PROGRAMA A — Policía Nacional 2027: marcas oficiales, lo que falta y fases. */
import { useState } from 'react'
import { Icon } from '../../../shared/components/Icon'
import { Button, Header, Label, Ring, Row, Sheet } from '../../../shared/components/ui'
import { Seg, TextInput } from '../../../shared/components/fields'
import { dateKey, formatDateShort } from '../../../shared/lib/utils'
import { useNav } from '../../../nav'
import { PHASES, POLICE_SOURCE, formatMark, parseMark, pointsFor, testById } from '../data/police'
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
  const c = useCoach()
  const { police, marks } = c
  const s = summarize(marks, police)
  const pp = phaseProgress(police)
  const toExam = weeksToExam(police)
  const [add, setAdd] = useState<PoliceTest | null>(null)
  const [openPhase, setOpenPhase] = useState<number | null>(null)
  const [confirm, setConfirm] = useState(false)

  return (
    <div className="scroll flex-1 px-5 pb-10">
      <h2 className="display text-[28px] mt-1">Escala Básica · 2027</h2>
      <p className="text-mute text-[13px] mt-2">Marcas oficiales 2025 · <a className="underline underline-offset-4 text-white" href={POLICE_SOURCE.url} target="_blank" rel="noopener">BOE</a>. Revisar cuando salga 2027.</p>

      {/* Estado global */}
      <div className="mt-5 bg-s1 rounded-[22px] p-5 flex items-center gap-5">
        <Ring value={(s.average ?? 0) / 10} size={104} stroke={9}>
          <div className="text-center"><div className="num display text-[30px] leading-none">{s.average !== undefined ? s.average.toFixed(1).replace('.', ',') : '—'}</div><div className="text-[10.5px] text-dim mt-1">de 10</div></div>
        </Ring>
        <div className="min-w-0">
        <Label>Nota actual · necesitas 5</Label>
        <div className={`mt-2 text-[16px] font-semibold ${s.passing === false ? 'text-danger' : s.passing ? 'text-glow' : 'text-white'}`}>
          {s.average === undefined ? `Medidas ${s.measured} de 3 pruebas` : s.passing ? 'Hoy aprobarías' : s.eliminatedBy.length ? 'Hoy: eliminado (hay un 0)' : 'Hoy no llegas a 5'}
        </div>
        {s.priority && <div className="text-[13px] text-mute mt-2">Mejora primero: <b className="text-white">{testById(s.priority).name}</b></div>}
        </div>
      </div>

      {/* Pruebas */}
      <Label className="mt-8">Pruebas oficiales</Label>
      <div className="mt-3 space-y-3">
        {s.tests.map((t) => {
          const def = testById(t.test)
          return (
            <div key={t.test} className="bg-s1 rounded-3xl p-4">
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-[17px]">{def.name}</div>
                  <div className="text-[12.5px] text-mute mt-0.5">Objetivo: <b className="text-white">{t.targetMark}</b> · Elimina: {def.eliminates}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className={`num display-b text-[34px] leading-none ${t.eliminated ? 'text-danger' : ''}`}>{t.points ?? '–'}<span className="text-mute text-[16px]">/10</span></div>
                </div>
              </div>
              <div className="mt-3 h-1.5 rounded-full bg-white/10 overflow-hidden"><div className={`h-full rounded-full ${t.eliminated ? 'bg-danger' : 'bg-glow'}`} style={{ width: `${Math.max(3, t.pct * 100)}%` }} /></div>
              <div className="flex items-center justify-between mt-3 gap-3">
                <div className="text-[13.5px] min-w-0">
                  {t.mark ? <><b>{formatMark(t.test, t.mark.value)}</b>{t.mark.approx && <span className="text-[#ffb340]"> · aprox.</span>}<span className="text-mute"> · {t.gap}</span></> : <span className="text-mute">Sin medir</span>}
                </div>
                <Button size="sm" variant="secondary" onClick={() => setAdd(t.test)}>Registrar</Button>
              </div>
            </div>
          )
        })}
      </div>

      {/* Fases */}
      <Label className="mt-9">Fases de preparación</Label>
      <p className="text-[13.5px] text-mute mt-2 leading-snug">
        {police.startDate ? `Semana ${pp.week + 1} · fase ${pp.phase.n}` : 'Pon la fecha de inicio abajo.'}{toExam !== undefined ? ` · ${toExam} semanas al examen` : ''}
      </p>
      <div className="mt-3">
        {PHASES.map((p) => {
          const cur = p.n === police.phase
          const open = openPhase === p.n || cur
          return (
            <div key={p.n} className="border-b border-white/10 last:border-0">
              <button onClick={() => setOpenPhase(openPhase === p.n ? null : p.n)} className="w-full flex items-center gap-3 py-3.5 text-left">
                <span className={`w-8 h-8 rounded-full grid place-items-center text-[13px] font-bold shrink-0 ${cur ? 'bg-white text-black' : p.n < police.phase ? 'bg-glow/30 text-glow' : 'bg-s2 text-mute'}`}>{p.n < police.phase ? <Icon name="check" size={15} stroke={3} /> : p.n}</span>
                <span className="flex-1"><span className="font-semibold block">{p.name}</span><span className="text-[12px] text-mute">{p.weeks[0]}-{p.weeks[1]} semanas</span></span>
                <Icon name={open ? 'up' : 'down'} size={16} className="text-dim" />
              </button>
              {open && (
                <div className="pb-4 pl-11 pr-1 text-[13.5px] leading-snug">
                  <p className="text-[#d8d8dc]">{p.goal}</p>
                  <div className="mt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-mute">Para pasar de fase</div>
                  <ul className="mt-1 space-y-1 text-[#d8d8dc]">{p.exit.map((f) => <li key={f}>✓ {f}</li>)}</ul>
                </div>
              )}
            </div>
          )
        })}
      </div>
      {police.phase < 5 && <Button variant="secondary" size="md" className="w-full mt-3" onClick={() => setConfirm(true)}>Pasar a la fase {police.phase + 1}</Button>}

      {/* Ajustes */}
      <Label className="mt-9">Ajustes del programa</Label>
      <div className="mt-3 space-y-3">
        <TextInput label="Inicio del programa" type="date" value={police.startDate ?? ''} onChange={(v) => c.updatePolice({ startDate: v || undefined })} />
        <TextInput label="Fecha del examen (si la conoces)" type="date" value={police.examDate ?? ''} onChange={(v) => c.updatePolice({ examDate: v || undefined })} hint="Déjala vacía hasta que se publique." />
        <div><div className="text-[13px] text-mute mb-2 font-medium">Puntuación objetivo por prueba</div>
          <Seg<number> value={police.targetPoints} onChange={(v) => c.updatePolice({ targetPoints: v })} options={[5, 6, 7, 8].map((n) => ({ v: n, l: `${n}` }))} /></div>
        <Row><div className="flex-1"><div className="font-semibold">Seguimiento médico hecho</div><div className="text-[12.5px] text-mute">Paso de la fase 1</div></div>
          <input type="checkbox" className="w-6 h-6 accent-white" checked={!!police.medicalReview} onChange={(e) => c.updatePolice({ medicalReview: e.target.checked })} aria-label="Seguimiento médico hecho" /></Row>
      </div>
      {marks.length > 0 && (
        <>
          <Label className="mt-9">Historial de marcas</Label>
          <div className="mt-2">
            {[...marks].sort((a, b) => b.ts - a.ts).map((m) => (
              <Row key={m.id}><div className="flex-1"><div className="font-semibold">{testById(m.test).name}: {formatMark(m.test, m.value)} <span className="text-mute font-normal">· {pointsFor(m.test, m.value)} pts{m.approx ? ' · aprox.' : ''}</span></div><div className="text-[12px] text-mute">{formatDateShort(m.ts)}{m.note ? ` · ${m.note}` : ''}</div></div>
                <button onClick={() => c.deleteMark(m.id)} aria-label="Borrar marca" className="text-dim active:text-danger"><Icon name="trash" size={17} /></button></Row>
            ))}
          </div>
        </>
      )}

      <MarkSheet test={add} onClose={() => setAdd(null)} />
      <Sheet open={confirm} onClose={() => setConfirm(false)} title={`¿Pasar a la fase ${police.phase + 1}?`}>
        <p className="text-mute leading-relaxed">Hazlo solo si cumples los criterios de esta fase.</p>
        <div className="mt-5 flex gap-2"><Button variant="secondary" className="flex-1" onClick={() => setConfirm(false)}>Todavía no</Button><Button className="flex-1" onClick={() => { c.updatePolice({ phase: police.phase + 1 }); setConfirm(false) }}>Confirmar</Button></div>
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
