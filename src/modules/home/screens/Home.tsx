/**
 * INICIO — resumen de todas las áreas SIN mezclar sus funciones:
 * cada tarjeta muestra un resumen y lleva a su sección (Gym, Combat, Filosofía, Progreso).
 * Lo único que se gestiona aquí son los indicadores globales de recuperación.
 */
import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { Icon } from '../../../shared/components/Icon'
import { Logo } from '../../../shared/components/Logo'
import { Button, Label, Ring, Sheet } from '../../../shared/components/ui'
import { RecoverySection } from '../../../shared/components/RecoverySection'
import { dateKey, formatDateLong, formatDateShort, formatNumber, formatDuration, greeting, startOfWeek, weekdayIndex, WEEKDAYS_SHORT } from '../../../shared/lib/utils'
import { loadBetween, sessionMinutes } from '../../../shared/services/fatigueService'
import { SLOT_SHORT, nextGym, todayPlan } from '../../../shared/services/planningService'
import { deloadStatus, readiness } from '../../../shared/services/recoveryService'
import { estimateMinutes } from '../../gym/services/workoutService'
import { INTENSITY_LABEL, isCombat } from '../../combat/services/combatService'
import { quoteOfDay } from '../../philosophy/services/philosophyService'
import { useNav } from '../../../nav'
import { useStore } from '../../../store'
import { useCoach } from '../../coach/store'
import { daysClean } from '../../coach/services/habitService'
import { summarize } from '../../coach/services/policeService'
import { formatMark } from '../../coach/data/police'
import { consecutiveHardDays } from '../../../shared/services/fatigueService'
import { recommend } from '../../../shared/services/safetyService'
import { streakWeeks } from '../../gym/services/workoutService'
import { WEEKDAYS } from '../../../shared/lib/utils'
import { SetupGuide } from '../components/SetupGuide'
import type { SlotType } from '../../../types'

const DAY = 86400000
const DOT: Record<SlotType, string> = { gym: 'bg-white/90 text-black', combat: 'bg-accent/90 text-black', recovery: 'bg-s3 text-white', rest: 'bg-s2 text-dim' }
const TODAY_LABEL: Record<SlotType, string> = { gym: 'Gimnasio', combat: 'Combate', recovery: 'Recuperación activa', rest: 'Descanso' }

export function HomeScreen() {
  const { profile, sessions, activities, wellness, plan, ctx, active, adjustment, deloadAction, planRoutine, startWorkout, setGymDays, showToast, weight } = useStore()
  const coach = useCoach()
  const { go, push } = useNav()
  const [checkin, setCheckin] = useState(false)
  const t = todayPlan(ctx)
  const gym = nextGym(ctx)
  const deload = deloadStatus(ctx)
  const r = readiness(wellness)
  const todayLogged = wellness.some((w) => w.id === dateKey())
  const today = weekdayIndex()
  const quote = quoteOfDay(new Date())
  const lastGym = sessions[0]
  const rec = recommend(wellness.find((w) => w.id === dateKey()) ?? r.entry, r.level, consecutiveHardDays(sessions, activities))
  const stop = rec.level === 'stop'
  const combatMin = profile.combatMinutes ?? 60
  const streak = streakWeeks(sessions, profile.weeklyGoal)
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

  const week = useMemo(() => {
    const start = startOfWeek()
    const end = start + 7 * DAY
    const g = sessions.filter((s) => s.endedAt >= start && s.endedAt < end)
    const a = activities.filter((x) => x.ts >= start && x.ts < end)
    const days = Array(7).fill(false) as boolean[]
    for (const s of g) days[Math.min(6, Math.floor((s.endedAt - start) / DAY))] = true
    for (const x of a) days[Math.min(6, Math.floor((x.ts - start) / DAY))] = true
    return { days, minutes: g.reduce((acc, s) => acc + sessionMinutes(s), 0) + a.reduce((acc, x) => acc + x.minutes, 0), load: loadBetween(sessions, activities, start, end).total, completed: g.length + a.filter(isCombat).length }
  }, [sessions, activities])
  const planned = plan.slots.filter((s) => s.type === 'gym' || s.type === 'combat' || s.routineDayId).length || profile.weeklyGoal
  const ago = (ts: number) => { const d = Math.floor((Date.now() - ts) / DAY); return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días` }

  return (
    <div className="scroll h-full pb-8">
      <div className="pt-safe px-6 pt-3">
        <div className="flex items-center justify-between"><Logo size={20} /><Label className="first-letter:uppercase !text-white/70">{formatDateLong()}</Label></div>
        <h1 className="display text-[56px] mt-8 text-shadow-soft">
          {greeting()}{profile.name.trim() ? <>,<br /><span className="text-white/70">{profile.name.trim()}</span></> : null}
        </h1>
        {t.slot && <p className="text-white/80 mt-3 text-[16px]">{TODAY_LABEL[t.slot.type]}{t.slot.label && t.slot.type !== 'rest' && t.slot.type !== 'recovery' ? ` · ${t.slot.label}` : ''}</p>}
      </div>

      <SetupGuide />

      <div className="px-6 mt-7 space-y-3">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="bg-s1 rounded-[28px] p-5">
            <Label>Entrenamiento de hoy</Label>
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
                <div className="display-b text-[32px] mt-0.5">{gym.day.name}</div>
                <div className="text-[13.5px] text-mute mt-1">{gym.day.exercises.length} ejercicios · ~{estimateMinutes(gym.day)} min</div>
                <div className="text-[13px] text-[#d8d8dc] mt-2.5 leading-snug"><b className="text-white">Objetivo:</b> {t.slot?.focus ?? 'Completar la sesión con técnica limpia y repeticiones en reserva.'}</div>
                <Button className="w-full mt-4" onClick={() => { startWorkout(planRoutine, gym.day); go('gym', 'today') }}>INICIAR ENTRENAMIENTO</Button></>
            ) : <div className="text-[15px] text-mute mt-2">Sin días asignados. Revisa Training → Semana.</div>}
            {lastGym && <div className="text-[12px] text-dim mt-3">Último: {lastGym.dayName} · {ago(lastGym.endedAt)}</div>}
          </div>
        </motion.div>

        {pending && (
          <div className="bg-s1 rounded-2xl p-4">
            <div className="font-semibold text-[15px]">Sesión pendiente: {pending.label}</div>
            <p className="text-[13.5px] text-mute mt-1 leading-snug">Se pasó sin registrar. {pending.suggest !== undefined ? `Puedes recolocarla el ${WEEKDAYS[pending.suggest].toLowerCase()}, sin doblar sesiones.` : 'No la dobles: sigue con la siguiente.'}</p>
            {pending.suggest !== undefined && pending.dayId && <Button size="sm" variant="secondary" className="mt-3" onClick={() => { const r = setGymDays(pending.dayId!, [pending.suggest!]); showToast(r.ok ? 'Sesión recolocada' : r.issues[0]?.message ?? 'No se pudo mover') }}>Recolocar el {WEEKDAYS[pending.suggest].toLowerCase()}</Button>}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => go('recovery', 'today')} className="text-left bg-s1 rounded-3xl p-4 active:bg-s2">
            <Label className="!text-[10px]">Recuperación</Label>
            <div className="display-b text-[26px] mt-3">{rec.level === 'unknown' ? 'Sin registro' : rec.title}</div>
            <div className="text-[12px] text-mute mt-1">{r.level === 'unknown' ? 'Registra sueño y energía' : `Nivel ${r.level === 'good' ? 'bueno' : r.level === 'moderate' ? 'medio' : 'bajo'}`}</div>
          </button>
          <button onClick={() => go('progress', 'police')} className="text-left bg-s1 rounded-3xl p-4 active:bg-s2">
            <Label className="!text-[10px]">Próximo objetivo</Label>
            <div className="display-b text-[26px] mt-3 leading-[1]">{next ? next.title : 'Mide tus pruebas'}</div>
            <div className="text-[12px] text-mute mt-1">{next ? next.sub : 'Policía Nacional 2027'}</div>
          </button>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <MiniStat label="Racha (sem.)" value={String(streak)} />
          <MiniStat label="Peso" value={weight !== undefined ? `${formatNumber(weight)}` : '—'} />
          <MiniStat label="Sin alcohol" value={coach.sobriety.alcohol ? `${daysClean(coach.sobriety.alcohol)} d` : '—'} />
        </div>
        <button onClick={() => go('philosophy', 'today')} className="w-full text-left bg-s1 rounded-[28px] p-5 active:bg-s2">
          <div className="flex items-center gap-2.5"><span className="w-8 h-8 rounded-full bg-s2 grid place-items-center text-glow"><Icon name="column" size={17} /></span><Label>Estoicismo</Label><span className="ml-auto text-[12px] font-semibold text-glow flex items-center gap-0.5">Abrir<Icon name="chev" size={14} /></span></div>
          <div className="text-[17px] font-semibold leading-snug tracking-tight mt-3.5">«{quote.text}»</div>
          <div className="text-[12.5px] text-mute mt-2">{quote.author}</div>
        </button>
      </div>

      {/* Recuperación: indicadores globales compartidos */}
      <section className="px-6 mt-10">
        <Label>Recuperación</Label>
        {t.slot?.type === 'recovery' && !t.done && (
          <button onClick={() => push({ name: 'shared.mobility' })} className="mt-3 w-full flex items-center gap-3 bg-s1 rounded-2xl px-4 py-3.5 text-left active:bg-s2">
            <Icon name="clock" size={20} className="text-glow" /><div className="flex-1"><div className="font-semibold text-[15px]">Recuperación activa</div><div className="text-[12.5px] text-mute mt-0.5">Movilidad</div></div><Icon name="chev" size={16} className="text-dim" />
          </button>
        )}
        {deload.state === 'active' && (
          <div className="mt-3 bg-s1 rounded-2xl p-4"><div className="font-bold">Descarga activa</div><p className="text-[13.5px] text-mute mt-1 leading-snug">Hasta el {formatDateShort(deload.endsAt!)}</p><Button variant="secondary" size="sm" className="mt-3" onClick={() => deloadAction('end')}>Terminar descarga</Button></div>
        )}
        {(deload.state === 'suggested' || deload.state === 'due-fine') && (
          <div className="mt-3 bg-s1 rounded-2xl p-4">
            <div className="font-bold">{deload.state === 'suggested' ? 'Descarga recomendada' : `Llevas ${deload.weeksSince} semanas sin descarga`}</div>
            <p className="text-[13.5px] text-mute mt-1 leading-snug">{deload.state === 'suggested' ? `${deload.reasons.join('. ')}.` : 'Puedes posponerla.'}</p>
            <div className="flex gap-2 mt-3"><Button size="sm" onClick={() => deloadAction('start')}>Iniciar descarga</Button><Button variant="secondary" size="sm" onClick={() => deloadAction('snooze')}>Más adelante</Button></div>
          </div>
        )}
        {adjustment.notes.map((n, i) => <p key={i} className="mt-3 text-[14px] leading-snug text-[#d8d8dc] flex gap-2.5"><Icon name="info" size={17} className="shrink-0 mt-0.5 text-glow" />{n}</p>)}
        {!todayLogged && (
          <button onClick={() => setCheckin(true)} className="mt-3 w-full flex items-center gap-3 bg-s1 rounded-2xl px-4 py-3.5 text-left active:bg-s2">
            <div className="flex-1"><div className="font-semibold text-[15px]">Registro de hoy</div><div className="text-[12.5px] text-mute mt-0.5">{r.level === 'unknown' ? 'Sueño y estado' : 'Actualizar'}</div></div>
            <Icon name="chev" size={16} className="text-dim" />
          </button>
        )}
        {todayLogged && !adjustment.notes.length && deload.state === 'not-due' && <p className="mt-2 text-[14px] text-mute">Recuperación {r.level === 'good' ? 'buena' : r.level === 'moderate' ? 'media' : r.level === 'low' ? 'baja' : 'registrada'}</p>}
      </section>

      {/* Progreso: resumen */}
      <section className="px-6 mt-11">
        <div className="flex items-end justify-between"><Label>Esta semana</Label><button onClick={() => go('progress')} className="text-[12px] font-semibold text-glow">Ver progreso</button></div>
        <div className="mt-4 flex items-center gap-5">
          <Ring value={week.completed / Math.max(1, planned)} size={84} stroke={7}><div className="num text-2xl font-bold leading-none">{week.completed}<span className="text-mute text-base">/{planned}</span></div></Ring>
          <div className="flex-1 flex justify-between">
            {WEEKDAYS_SHORT.map((l, i) => {
              const s = plan.slots[i]; const done = week.days[i]; const isToday = i === today
              return (
                <div key={i} className="flex flex-col items-center gap-2">
                  <div className={`w-8 h-8 rounded-full grid place-items-center text-[11px] font-bold ${s ? DOT[s.type] : 'bg-s2'} ${isToday ? 'ring-2 ring-white ring-offset-2 ring-offset-bg' : ''} ${done ? '' : 'opacity-60'}`} aria-label={`${l}: ${s?.label ?? ''}${done ? ', hecho' : ''}`}>
                    {done ? <Icon name="check" size={15} stroke={3.2} /> : s ? SLOT_SHORT[s.type] : ''}
                  </div>
                  <span className={`text-[11px] font-semibold ${isToday ? 'text-white' : 'text-dim'}`}>{l}</span>
                </div>
              )
            })}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 mt-7">
          <MiniStat label="Días" value={`${week.days.filter(Boolean).length}`} />
          <MiniStat label="Tiempo" value={week.minutes ? formatDuration(week.minutes * 60000) : '0 min'} />
          <MiniStat label="Carga (UA)" value={formatNumber(Math.round(week.load), 0)} />
        </div>
      </section>

      <Sheet open={checkin} onClose={() => setCheckin(false)} title="Cómo te sientes hoy"><div className="space-y-5 pb-4"><RecoverySection /></div></Sheet>
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-s1 rounded-3xl px-4 pt-4 pb-3.5">
      <Label className="!text-[10px]">{label}</Label>
      <div className="num display-b text-[34px] leading-none mt-5 whitespace-nowrap">{value}</div>
    </div>
  )
}
