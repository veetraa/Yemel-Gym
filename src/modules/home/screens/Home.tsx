/**
 * INICIO — resumen de todas las áreas SIN mezclar sus funciones:
 * cada tarjeta muestra un resumen y lleva a su sección (Gym, Combat, Filosofía, Progreso).
 * Lo único que se gestiona aquí son los indicadores globales de recuperación.
 */
import { motion } from 'framer-motion'
import { useState } from 'react'
import { Icon } from '../../../shared/components/Icon'
import { Logo } from '../../../shared/components/Logo'
import { Button, Label, Sheet } from '../../../shared/components/ui'
import { RecoverySection } from '../../../shared/components/RecoverySection'
import { dateKey, formatDateLong, greeting, startOfWeek, weekdayIndex } from '../../../shared/lib/utils'
import { nextGym, todayPlan } from '../../../shared/services/planningService'
import { readiness, yesterdayEntry } from '../../../shared/services/recoveryService'
import { estimateMinutes } from '../../gym/services/workoutService'
import { INTENSITY_LABEL } from '../../combat/services/combatService'
import { quoteOfDay } from '../../philosophy/services/philosophyService'
import { useNav } from '../../../nav'
import { useStore } from '../../../store'
import { useCoach } from '../../coach/store'
import { NextSteps, QuickStart } from '../components/HomeExtras'
import { backupReminder, snoozeUntil } from '../../../shared/services/backupReminder'
import { summarize } from '../../coach/services/policeService'
import { formatMark } from '../../coach/data/police'
import { consecutiveHardDays } from '../../../shared/services/fatigueService'
import { recommend } from '../../../shared/services/safetyService'
import { WEEKDAYS } from '../../../shared/lib/utils'
import { StopwatchSheet, StopwatchWidget } from '../../coach/components/Stopwatch'
import type { SlotType } from '../../../types'

const DAY = 86400000
const TODAY_LABEL: Record<SlotType, string> = { gym: 'Gimnasio', combat: 'Combate', recovery: 'Recuperación activa', rest: 'Descanso' }

export function HomeScreen() {
  const { profile, sessions, activities, wellness, plan, ctx, active, planRoutine, startWorkout, setGymDays, showToast, saveWellness, settings, updateSettings, backupNow } = useStore()
  const coach = useCoach()
  const { go, push } = useNav()
  const [checkin, setCheckin] = useState(false)
  const [timer, setTimer] = useState(false)
  const water = coach.habits.find((h) => h.id === dateKey())?.waterMl ?? 0
  const weekStart = startOfWeek()
  const doneWeek = sessions.filter((x) => x.endedAt >= weekStart).length
  const plannedWeek = plan.slots.filter((x) => x.type === 'gym').length
  const yesterday = yesterdayEntry(wellness)
  const hasToday = wellness.some((w) => w.id === dateKey() && (w.sleepHours !== undefined || w.energy !== undefined))
  const bk = backupReminder({ lastBackupAt: settings.lastBackupAt, snoozedUntil: settings.backupSnoozedUntil, records: sessions.length + activities.length + wellness.length + coach.marks.length, now: Date.now() })
  const t = todayPlan(ctx)
  const gym = nextGym(ctx)
  const r = readiness(wellness)
  const today = weekdayIndex()
  const quote = quoteOfDay(new Date())
  const lastGym = sessions[0]
  const rec = recommend(wellness.find((w) => w.id === dateKey()) ?? r.entry, r.level, consecutiveHardDays(sessions, activities))
  const stop = rec.level === 'stop'
  const combatMin = profile.combatMinutes ?? 60
  const ps = summarize(coach.marks, coach.police)
  const weakest = ps.tests.filter((x) => x.mark && !x.eliminated && x.nextMark).sort((a, b) => (a.points ?? 0) - (b.points ?? 0))[0]
  const elim = ps.tests.find((x) => x.eliminated)
  const unmeasured = ps.tests.find((x) => !x.mark)
  const next = elim ? { title: elim.test === 'pullups' ? '5 dominadas' : 'Salir del 0', sub: `Hoy ${formatMark(elim.test, elim.mark!.value)}: elimina` }
    : unmeasured ? { title: 'Medir prueba', sub: `Falta: ${unmeasured.test === 'agility' ? 'agilidad' : unmeasured.test === 'run1000' ? '1.000 m' : 'dominadas'}` }
    : weakest ? { title: weakest.nextMark!, sub: `Siguiente punto en ${weakest.test === 'agility' ? 'agilidad' : weakest.test === 'run1000' ? '1.000 m' : 'dominadas'}` } : undefined
  // Sesión de gimnasio planificada en un día ya pasado de esta semana y sin registrar
  const pending = (() => {
    const monday = startOfWeek()
    for (const sl of plan.slots) {
      if (sl.type !== 'gym' || !sl.routineDayId || sl.day >= today) continue
      const dayStart = monday + sl.day * DAY
      if (sessions.some((x) => x.endedAt >= dayStart && x.endedAt < dayStart + DAY) || sessions.some((x) => x.endedAt >= dayStart)) continue
      const free = plan.slots.find((x) => x.day > today && (x.type === 'rest' || x.type === 'recovery') && !(profile.restDays ?? []).includes(x.day))
      return { label: sl.label, dayId: sl.routineDayId, suggest: free?.day }
    }
    return undefined
  })()

  const ago = (ts: number) => { const d = Math.floor((Date.now() - ts) / DAY); return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días` }

  return (
    <div className="scroll h-full pb-8">
      <div className="pt-safe px-5 pt-3">
        <div className="flex items-center justify-between"><Logo size={16} /><span className="text-[13px] text-dim first-letter:uppercase">{formatDateLong()}</span></div>
        <h1 className="display text-[34px] mt-7">{greeting()}{profile.name.trim() ? `, ${profile.name.trim()}` : ''}</h1>
        {t.slot && <span className="inline-block mt-2.5 text-[13px] font-semibold text-glow bg-glow/10 rounded-full px-3 py-1">{TODAY_LABEL[t.slot.type]}{t.slot.label && t.slot.type !== 'rest' && t.slot.type !== 'recovery' ? ` · ${t.slot.label}` : ''}</span>}
      </div>

      <div className="px-5 mt-6 space-y-3">
        {bk.due && (
          <div className="bg-s1 rounded-[22px] p-4">
            <div className="font-bold">Haz una copia de seguridad</div>
            <p className="text-[13.5px] text-mute mt-1 leading-snug">{bk.neverDone ? 'Todavía no has hecho ninguna.' : `Hace ${bk.days} días de la última.`} Si borras los datos de Safari o pierdes el móvil, lo perderías todo.</p>
            <div className="flex gap-2 mt-3"><Button size="sm" className="flex-1" onClick={() => void backupNow()}>Hacer copia</Button><Button size="sm" variant="ghost" onClick={() => updateSettings({ backupSnoozedUntil: snoozeUntil(Date.now()) })}>Más tarde</Button></div>
          </div>
        )}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="rounded-[22px] p-5 bg-gradient-to-br from-[#3a1d10] to-s1 ring-1 ring-inset ring-glow/25">
            <Label className="!text-glow/80">Entrenamiento de hoy</Label>
            {active ? (
              <><div className="display-b text-[32px] mt-2">{active.dayName}</div><div className="text-[13.5px] text-glow mt-1 font-semibold">Sesión en curso</div>
                <Button className="w-full mt-4" onClick={() => go('gym', 'today')}>CONTINUAR</Button></>
            ) : stop ? (
              <><div className="display-b text-[30px] mt-2">Hoy, sin entrenar</div><p className="text-[14px] text-mute mt-2 leading-snug">{rec.text}</p></>
            ) : t.slot?.type === 'combat' && !gym?.label.startsWith('Hoy') ? (
              <><div className="display-b text-[32px] mt-2">{t.slot.label}</div>
                <div className="text-[13.5px] text-mute mt-1">~{combatMin} min{t.slot.intensity ? ` · intensidad ${INTENSITY_LABEL[t.slot.intensity].toLowerCase()}` : ''}</div>
                <Button variant="secondary" className="w-full mt-4" onClick={() => go('combat', 'overview')}>Ver combate</Button></>
            ) : gym ? (
              <><div className="text-[12.5px] text-mute font-semibold mt-2">{gym.label === 'Hoy' ? 'Hoy' : `Próximo · ${gym.label}`}</div>
                <div className="display-b text-[28px] mt-0.5">{gym.day.name}</div>
                <div className="text-[13.5px] text-mute mt-1">{gym.day.exercises.length} ejercicios · ~{estimateMinutes(gym.day)} min</div>
                <Button className="w-full mt-4" onClick={() => { startWorkout(planRoutine, gym.day); go('gym', 'today') }}>INICIAR ENTRENAMIENTO</Button></>
            ) : <div className="text-[15px] text-mute mt-2">Sin días asignados. Revisa Training → Semana.</div>}
            {lastGym && <div className="text-[12px] text-dim mt-3">Último: {lastGym.dayName} · {ago(lastGym.endedAt)}</div>}
          </div>
        </motion.div>

        <QuickStart />
        <NextSteps />

        {pending && (
          <div className="bg-s1 rounded-2xl p-4">
            <div className="font-semibold text-[15px]">Sesión pendiente: {pending.label}</div>
            <p className="text-[13.5px] text-mute mt-1 leading-snug">{pending.suggest !== undefined ? `Muévela al ${WEEKDAYS[pending.suggest].toLowerCase()}. Sin dobles.` : 'No la dobles. Sigue con la siguiente.'}</p>
            {pending.suggest !== undefined && pending.dayId && <Button size="sm" variant="secondary" className="mt-3" onClick={() => { const r = setGymDays(pending.dayId!, [pending.suggest!]); showToast(r.ok ? 'Sesión recolocada' : r.issues[0]?.message ?? 'No se pudo mover') }}>Recolocar el {WEEKDAYS[pending.suggest].toLowerCase()}</Button>}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-s1 rounded-3xl p-4">
            <Label className="!text-[10px]">Agua</Label>
            <div className="display-b text-[26px] mt-3">{(water / 1000).toFixed(2).replace(/0$/, '')} L</div>
            <div className="h-1.5 rounded-full bg-s3 mt-2 overflow-hidden"><div className="h-full bg-glow" style={{ width: `${Math.min(100, water / coach.waterGoalMl * 100)}%` }} /></div>
            <div className="flex gap-1.5 mt-3"><button className="flex-1 h-9 rounded-xl bg-s2 text-[13px] font-semibold active:bg-s3" onClick={() => coach.addWater(250)}>+250</button><button className="flex-1 h-9 rounded-xl bg-s2 text-[13px] font-semibold active:bg-s3" onClick={() => coach.addWater(500)}>+500</button></div>
          </div>
          <button onClick={() => setTimer(true)} className="text-left bg-s1 rounded-3xl p-4 active:bg-s2">
            <Label className="!text-[10px]">Cronómetro</Label>
            <StopwatchWidget />
          </button>
          <button onClick={() => push({ name: 'shared.week' })} className="text-left bg-s1 rounded-3xl p-4 active:bg-s2">
            <Label className="!text-[10px]">Semana</Label>
            <div className="display-b text-[26px] mt-3">{doneWeek}/{plannedWeek}</div>
            <div className="text-[12px] text-mute mt-1">sesiones hechas (automático)</div>
          </button>
          {!hasToday && yesterday ? (
            <button onClick={() => { saveWellness({ ...yesterday, id: dateKey(), symptoms: undefined }); showToast('Guardado igual que ayer') }} className="text-left bg-s1 rounded-3xl p-4 active:bg-s2">
              <Label className="!text-[10px]">Check-in</Label>
              <div className="display-b text-[22px] mt-3 leading-[1.05]">Igual que ayer</div>
              <div className="text-[12px] text-mute mt-1">Un toque. Cambia lo que no sea así.</div>
            </button>
          ) : (
          <button onClick={() => setCheckin(true)} className="text-left bg-s1 rounded-3xl p-4 active:bg-s2">
            <Label className="!text-[10px]">Recuperación</Label>
            <div className="display-b text-[26px] mt-3">{rec.level === 'unknown' ? 'Sin registro' : rec.title}</div>
            <div className="text-[12px] text-mute mt-1">{r.level === 'unknown' ? 'Registra sueño y energía' : `Nivel ${r.level === 'good' ? 'bueno' : r.level === 'moderate' ? 'medio' : 'bajo'}`}</div>
          </button>
          )}
          <button onClick={() => go('police')} className="text-left bg-s1 rounded-3xl p-4 active:bg-s2">
            <Label className="!text-[10px]">Próximo objetivo</Label>
            <div className="display-b text-[26px] mt-3 leading-[1]">{next ? next.title : 'Mide tus pruebas'}</div>
            <div className="text-[12px] text-mute mt-1">{next ? next.sub : 'Policía Nacional 2027'}</div>
          </button>
        </div>
        <button onClick={() => go('philosophy', 'today')} className="w-full text-left bg-s1 rounded-[22px] p-5 active:bg-s2">
          <div className="flex items-center gap-2.5"><span className="w-8 h-8 rounded-full bg-s2 grid place-items-center text-glow"><Icon name="column" size={17} /></span><Label>Estoicismo</Label><span className="ml-auto text-[12px] font-semibold text-glow flex items-center gap-0.5">Abrir<Icon name="chev" size={14} /></span></div>
          <div className="text-[17px] font-semibold leading-snug tracking-tight mt-3.5">«{quote.text}»</div>
          <div className="text-[12.5px] text-mute mt-2">{quote.author}</div>
        </button>
      </div>

      <StopwatchSheet open={timer} onClose={() => setTimer(false)} />
      <Sheet open={checkin} onClose={() => setCheckin(false)} title="Cómo te sientes hoy"><div className="space-y-5 pb-4"><RecoverySection /></div></Sheet>
    </div>
  )
}

