import { LineChart } from '../../../shared/components/Charts'
import { Label } from '../../../shared/components/ui'
import { useNav } from '../../../nav'
import { TESTS, formatMark, testById } from '../data/police'
import { summarize } from '../services/policeService'
import { useCoach } from '../store'

/** Progreso → Policía: evolución de cada prueba y distancia al objetivo oficial. */
export function PoliceProgress() {
  const { police, marks } = useCoach()
  const { push } = useNav()
  const s = summarize(marks, police)
  return (
    <div className="scroll h-full pb-10"><div className="px-5 pt-4 space-y-7">
      <div>
        <Label>Distancia a los requisitos oficiales</Label>
        <div className="mt-3 space-y-3">
          {s.tests.map((t) => (
            <div key={t.test}>
              <div className="flex justify-between text-[14px]"><b>{testById(t.test).name}</b><span className="text-mute">{t.points ?? '–'} / {police.targetPoints} pts</span></div>
              <div className="mt-1.5 h-1.5 rounded-full bg-white/10 overflow-hidden"><div className={`h-full rounded-full ${t.eliminated ? 'bg-danger' : 'bg-glow'}`} style={{ width: `${Math.max(3, t.pct * 100)}%` }} /></div>
              <div className="text-[12.5px] text-mute mt-1">{t.mark ? `${formatMark(t.test, t.mark.value)} → objetivo ${t.targetMark} · ${t.gap}` : 'Sin medir'}</div>
            </div>
          ))}
        </div>
      </div>
      {TESTS.map((t) => {
        const pts = marks.filter((m) => m.test === t.id).sort((a, b) => a.ts - b.ts).map((m) => ({ ts: m.ts, v: m.value }))
        return pts.length > 1 ? <div key={t.id}><Label>{t.name} — evolución</Label><div className="mt-3"><LineChart points={pts} unit={t.unit} /></div></div> : null
      })}
      <p className="text-[13px] text-dim">La gráfica aparece con 2 marcas o más.</p>
      <button onClick={() => push({ name: 'coach.police' })} className="w-full h-12 rounded-full bg-s2 ring-1 ring-inset ring-white/10 font-semibold active:bg-s3">Abrir programa Policía</button>
    </div></div>
  )
}
