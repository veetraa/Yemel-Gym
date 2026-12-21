/** PROGRAMA B — Hybrid Athlete / MMA: estructura semanal, reglas para combinar gimnasio y combate sin sobrecargar. */
import { Button, Header, Label, Row } from '../../../shared/components/ui'
import { SLOT_LABEL, isDemandingCombat } from '../../../shared/services/planningService'
import { deloadStatus } from '../../../shared/services/recoveryService'
import { WEEKDAYS } from '../../../shared/lib/utils'
import { useNav } from '../../../nav'
import { useStore } from '../../../store'

export function HybridProgram() {
  const { pop } = useNav()
  return (
    <div className="h-full flex flex-col">
      <Header title="Hybrid Athlete" onBack={pop} />
      <HybridBody />
    </div>
  )
}

export function HybridBody() {
  const { profile, plan, planRoutine, ctx } = useStore()
  const { go, pop } = useNav()
  const dl = deloadStatus(ctx)
  const gym = plan.slots.filter((s) => s.type === 'gym').length
  const combat = plan.slots.filter((s) => s.type === 'combat').length
  const hard = plan.slots.filter((s) => isDemandingCombat(s)).length
  return (
    <div className="scroll flex-1 px-6 pb-10">
      <h2 className="display text-[40px] mt-1">Fuerza · potencia · combate</h2>

      <div className="grid grid-cols-3 gap-3 mt-5">
        {[['Gimnasio', gym, profile.weeklyGoal], ['Combate', combat, profile.contactSessionsPerWeek ?? 0], ['Duros', hard, 1]].map(([l, n, t]) => (
          <div key={l as string} className="bg-s1 rounded-2xl px-3.5 py-3"><div className="num text-[24px] font-bold leading-none">{n as number}<span className="text-mute text-base">/{t as number}</span></div><Label className="mt-1.5 !text-[10px]">{l as string}</Label></div>
        ))}
      </div>

      <Label className="mt-8">Semana tipo</Label>
      <div className="mt-2">
        {plan.slots.map((s) => (
          <Row key={s.day}><span className="w-12 text-[12px] font-semibold uppercase tracking-wider text-mute">{WEEKDAYS[s.day].slice(0, 3)}</span><span className="flex-1 font-semibold truncate">{s.label}</span><span className="text-[11px] text-mute">{SLOT_LABEL[s.type]}</span></Row>
        ))}
      </div>

      <Label className="mt-8">Reglas</Label>
      <ul className="mt-3 space-y-2 text-[14.5px] leading-snug text-[#d8d8dc]">
        <li>· Gimnasio por la mañana, combate por la tarde.</li>
        <li>· Una sola sesión dura de combate por semana.</li>
        <li>· Piernas pesadas, no el día antes de sparring.</li>
        <li>· Descarga cada {profile.deloadEveryWeeks ?? 5} semanas.</li>
      </ul>
      <p className="text-[13px] text-mute mt-4">{dl.state === 'active' ? 'Descarga en curso.' : dl.state === 'suggested' ? 'Toca descarga (mira Recovery).' : `Rutina: ${planRoutine?.name ?? 'ninguna'}`}</p>

      <div className="grid grid-cols-2 gap-2 mt-6">
        <Button variant="secondary" size="md" onClick={() => { pop(); go('gym', 'routines') }}>Rutinas</Button>
        <Button variant="secondary" size="md" onClick={() => { pop(); go('combat', 'overview') }}>Combate</Button>
      </div>
    </div>
  )
}
