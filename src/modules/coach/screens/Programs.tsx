import { Icon } from '../../../shared/components/Icon'
import { Label } from '../../../shared/components/ui'
import { useNav } from '../../../nav'
import { useStore } from '../../../store'
import { PHASES } from '../data/police'
import { phaseProgress, summarize, weeksToExam } from '../services/policeService'
import { useCoach } from '../store'

/** Training → Programas: los dos programas independientes. */
export function ProgramsPanel() {
  const { push } = useNav()
  const { police, marks } = useCoach()
  const { plan, profile, planRoutine } = useStore()
  const s = summarize(marks, police)
  const pp = phaseProgress(police)
  const toExam = weeksToExam(police)
  const gym = plan.slots.filter((x) => x.type === 'gym').length
  const combat = plan.slots.filter((x) => x.type === 'combat').length
  return (
    <div className="scroll h-full pb-10">
      <div className="px-6 pt-3 space-y-3">
        <button onClick={() => push({ name: 'coach.police' })} className="w-full text-left bg-s1 rounded-[28px] p-5 active:bg-s2">
          <div className="flex items-center gap-2.5"><Label>Programa A</Label><Icon name="chev" size={16} className="ml-auto text-dim" /></div>
          <div className="display-b text-[30px] mt-2">Policía Nacional 2027</div>
          <div className="text-[13.5px] text-mute mt-1">Fase {pp.phase.n}: {pp.phase.name}{police.startDate ? ` · semana ${pp.week + 1}` : ''}{toExam !== undefined ? ` · ${toExam} sem. al examen` : ''}</div>
          <div className="flex gap-2 mt-4">
            {s.tests.map((t) => <div key={t.test} className="flex-1 bg-black/25 rounded-2xl px-3 py-2"><div className={`num text-[22px] font-bold leading-none ${t.eliminated ? 'text-danger' : ''}`}>{t.points ?? '—'}<span className="text-mute text-[12px]">/10</span></div><Label className="mt-1 !text-[9.5px]">{t.test === 'agility' ? 'Agilidad' : t.test === 'pullups' ? 'Dominadas' : '1.000 m'}</Label></div>)}
          </div>
          <div className="text-[12.5px] text-mute mt-3">{s.average === undefined ? `${s.measured}/3 pruebas medidas` : `Nota actual ${s.average.toFixed(1).replace('.', ',')} · ${s.passing ? 'aprobarías' : 'no aprobarías aún'}`}</div>
        </button>

        <button onClick={() => push({ name: 'coach.hybrid' })} className="w-full text-left bg-s1 rounded-[28px] p-5 active:bg-s2">
          <div className="flex items-center gap-2.5"><Label>Programa B</Label><Icon name="chev" size={16} className="ml-auto text-dim" /></div>
          <div className="display-b text-[30px] mt-2">Hybrid Athlete · MMA</div>
          <div className="text-[13.5px] text-mute mt-1">{profile.athleteType ?? 'Hybrid'} · {gym} gimnasio + {combat} combate por semana</div>
          <div className="text-[12.5px] text-mute mt-3">Rutina activa: {planRoutine?.name ?? 'ninguna'}</div>
        </button>

        <p className="text-[12.5px] text-dim leading-snug px-1">Son independientes pero comparten peso corporal, descanso y recuperación. Fases del programa A: {PHASES.map((p) => p.name).join(' → ')}.</p>
      </div>
    </div>
  )
}
