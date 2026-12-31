/** Inicio: «Empezar ahora» (correr, bici, andar, gimnasio, apuntar a mano) y «Siguientes pasos» (solo lo que falta). */
import { useState } from 'react'
import { Icon } from '../../../shared/components/Icon'
import { ManualSheet } from '../../../shared/components/ManualSheet'
import { Label } from '../../../shared/components/ui'
import { formatNumber } from '../../../shared/lib/utils'
import { useNav } from '../../../nav'
import { useStore } from '../../../store'
import { useCoach } from '../../coach/store'

export function QuickStart() {
  const { go, push } = useNav()
  const [manual, setManual] = useState(false)
  const items = [
    { label: 'Gimnasio', icon: 'gym', run: () => go('gym', 'today') },
    { label: 'Correr', icon: 'bolt', run: () => push({ name: 'routes.run', sport: 'Correr' }) },
    { label: 'Bici', icon: 'flame', run: () => push({ name: 'routes.run', sport: 'Bici' }) },
    { label: 'Andar', icon: 'play', run: () => push({ name: 'routes.run', sport: 'Andar' }) },
  ]
  return (
    <div className="bg-s1 rounded-[22px] p-4">
      <div className="flex items-center justify-between"><Label>Empezar ahora</Label><button onClick={() => setManual(true)} className="text-[13px] font-semibold text-glow">Apuntar a mano</button></div>
      <div className="grid grid-cols-4 gap-2 mt-3">
        {items.map((i) => (
          <button key={i.label} onClick={i.run} className="flex flex-col items-center gap-1.5 active:opacity-70">
            <span className="w-14 h-14 rounded-full bg-s2 ring-1 ring-inset ring-white/10 grid place-items-center text-glow"><Icon name={i.icon} size={24} /></span>
            <span className="text-[12.5px] font-semibold">{i.label}</span>
          </button>
        ))}
      </div>
      <ManualSheet open={manual} onClose={() => setManual(false)} />
    </div>
  )
}

export function NextSteps() {
  const { profile, routines, sessions, settings, updateSettings, backupNow } = useStore()
  const coach = useCoach()
  const { go } = useNav()
  const real = (t: string) => coach.marks.some((m) => m.test === t && !m.approx)
  const steps = [
    { done: profile.weightKg !== undefined, title: 'Tu punto de partida', sub: profile.weightKg !== undefined ? `${formatNumber(profile.weightKg)} kg` : 'Apunta tu peso en Perfil', run: () => go('profile') },
    { done: sessions.length > 0 || routines.some((r) => r.id !== 'hybrid-default'), title: 'Tu plan de entreno', sub: 'Crea tu rutina o empieza con la de hoy', run: () => go('gym', 'routines') },
    { done: !!coach.police.startDate, title: 'Fecha de inicio de Policía', sub: 'Para contar las semanas al examen', run: () => go('police') },
    { done: real('agility') && real('pullups') && real('run1000'), title: 'Mide tus 3 pruebas', sub: 'Con el cronómetro, para saber tu punto de partida', run: () => go('police') },
    { done: settings.lastBackupAt !== undefined, title: 'Tu primera copia de seguridad', sub: 'Por si pierdes el móvil', run: () => void backupNow() },
  ]
  const left = steps.filter((s) => !s.done)
  if (!left.length || settings.stepsHidden) return null
  return (
    <div className="bg-s1 rounded-[22px] p-4">
      <div className="flex items-center justify-between"><Label>Siguientes pasos</Label><span className="text-[13px] text-mute">{steps.length - left.length} de {steps.length}</span></div>
      <div className="mt-1">
        {steps.map((s) => (
          <button key={s.title} onClick={s.done ? undefined : s.run} className="w-full flex items-center gap-3 py-3 text-left border-b border-line last:border-0">
            <span className={`w-7 h-7 rounded-full grid place-items-center shrink-0 ${s.done ? 'bg-ok text-[#0a0e13]' : 'ring-2 ring-white/20'}`}>{s.done && <Icon name="check" size={15} />}</span>
            <span className="flex-1 min-w-0"><span className={`block font-semibold ${s.done ? 'text-mute' : ''}`}>{s.title}</span><span className="block text-[13px] text-mute truncate">{s.sub}</span></span>
            {!s.done && <Icon name="chev" size={16} className="text-dim" />}
          </button>
        ))}
      </div>
      <button onClick={() => updateSettings({ stepsHidden: true })} className="text-[12.5px] text-dim mt-1">Ocultar</button>
    </div>
  )
}
