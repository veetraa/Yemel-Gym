/** RECOVERY — registro diario, recomendación de intensidad, hábitos y salud. */
import { useState } from 'react'
import { RecoverySection } from '../../../shared/components/RecoverySection'
import { SubTabs } from '../../../shared/components/SubTabs'
import { Button, Header, Label, Sheet } from '../../../shared/components/ui'
import { dateKey, formatNumber } from '../../../shared/lib/utils'
import { consecutiveHardDays } from '../../../shared/services/fatigueService'
import { deloadStatus, readiness } from '../../../shared/services/recoveryService'
import { recommend } from '../../../shared/services/safetyService'
import { useNav } from '../../../nav'
import { useStore } from '../../../store'
import { SUBSTANCE_LABEL, bestStreak, daysClean, sobrietyMessage, waterOf } from '../../coach/services/habitService'
import { useCoach } from '../../coach/store'
import type { Substance } from '../../coach/types'
import { TextArea } from './TextArea'

const SUBS = [{ key: 'today', label: 'Hoy' }, { key: 'habits', label: 'Hábitos' }, { key: 'health', label: 'Salud' }]
const TONE = { stop: 'bg-danger/15 ring-danger/40', recover: 'bg-[#f5c451]/10 ring-[#f5c451]/40', moderate: 'bg-[#f5c451]/10 ring-[#f5c451]/30', normal: 'bg-glow/10 ring-glow/30', light: 'bg-glow/10 ring-glow/30', unknown: 'bg-s1 ring-white/10' } as const

export function RecoveryScreen({ onBack }: { onBack?: () => void }) {
  const { sub, setSub } = useNav()
  const key = sub.recovery ?? 'today'
  return (
    <div className="h-full flex flex-col">
      <Header title="Hábitos y recuperación" large onBack={onBack} />
      <SubTabs id="recovery" items={SUBS} value={key} onChange={(k) => setSub('recovery', k)} />
      <div className="flex-1 min-h-0 relative"><div className="absolute inset-0">
        {key === 'today' && <TodayPanel />}
        {key === 'habits' && <HabitsPanel />}
        {key === 'health' && <HealthPanel />}
      </div></div>
    </div>
  )
}

export function RecommendationCard() {
  const { wellness, sessions, activities, ctx, deloadAction } = useStore()
  const r = readiness(wellness)
  const rec = recommend(wellness.find((w) => w.id === dateKey()) ?? r.entry, r.level, consecutiveHardDays(sessions, activities))
  const dl = deloadStatus(ctx)
  return (
    <div className={`rounded-[22px] p-5 ring-1 ring-inset ${TONE[rec.level]}`}>
      <Label>Intensidad recomendada hoy</Label>
      <div className="display-b text-[30px] mt-2">{rec.title}</div>
      <p className="text-[15px] text-[#e4e4e8] leading-snug mt-2">{rec.text}</p>
      {rec.reasons.length > 0 && <ul className="mt-2 text-[13px] text-mute space-y-0.5">{rec.reasons.map((x) => <li key={x}>· {x}</li>)}</ul>}
      {rec.level !== 'stop' && rec.level !== 'unknown' && <div className="text-[12.5px] text-mute mt-3">Haz el {Math.round(rec.volume * 100)} % del plan.</div>}
      {dl.state === 'suggested' && <Button size="sm" variant="secondary" className="mt-3" onClick={() => deloadAction('start')}>Iniciar semana de descarga</Button>}
    </div>
  )
}

function TodayPanel() {
  return (
    <div className="scroll h-full pb-10"><div className="px-5 pt-3 space-y-5">
      <RecommendationCard />
      <div><Label>Registro de hoy</Label><div className="mt-3 space-y-4"><RecoverySection /></div></div>
    </div></div>
  )
}

function HabitsPanel() {
  const c = useCoach()
  const { wellness, sessions, profile } = useStore()
  const today = dateKey()
  const water = waterOf(c.habits, today)
  const sleep = wellness.filter((w) => w.sleepHours !== undefined).sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, 7)
  const avgSleep = sleep.length ? sleep.reduce((a, w) => a + (w.sleepHours ?? 0), 0) / sleep.length : undefined
  const trainedToday = sessions.some((s) => dateKey(new Date(s.endedAt)) === today)
  void profile
  return (
    <div className="scroll h-full pb-10"><div className="px-5 pt-3 space-y-6">
      <div className="bg-s1 rounded-[22px] p-5">
        <Label>Agua hoy</Label>
        <div className="num display text-[40px] leading-none mt-2">{formatNumber(water / 1000, 2)}<span className="text-mute text-[18px]"> / {formatNumber(c.waterGoalMl / 1000, 1)} L</span></div>
        <div className="mt-3 h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-glow" style={{ width: `${Math.min(100, (water / c.waterGoalMl) * 100)}%` }} /></div>
        <div className="flex gap-2 mt-4">
          {[250, 500].map((ml) => <Button key={ml} size="sm" variant="secondary" onClick={() => c.addWater(ml)}>+{ml} ml</Button>)}
          <Button size="sm" variant="ghost" onClick={() => c.addWater(-250)}>−250</Button>
        </div>
      </div>

      {(['alcohol', 'shisha'] as Substance[]).map((s) => <SobrietyCard key={s} s={s} />)}

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-s1 rounded-2xl px-4 py-3"><div className="num text-[26px] font-bold leading-none">{avgSleep !== undefined ? formatNumber(avgSleep) : '—'}<span className="text-mute text-sm"> h</span></div><Label className="mt-1.5 !text-[10px]">Sueño medio (7 registros)</Label></div>
        <div className="bg-s1 rounded-2xl px-4 py-3"><div className="num text-[26px] font-bold leading-none">{trainedToday ? 'Sí' : 'No'}</div><Label className="mt-1.5 !text-[10px]">Entrenado hoy</Label></div>
      </div>
    </div></div>
  )
}

function SobrietyCard({ s }: { s: Substance }) {
  const c = useCoach()
  const st = c.sobriety[s]
  const [sheet, setSheet] = useState<'start' | 'lapse' | null>(null)
  const [ago, setAgo] = useState('0')
  const days = daysClean(st)
  return (
    <div className="bg-s1 rounded-[22px] p-5">
      <Label>{SUBSTANCE_LABEL[s]} · días sin consumir</Label>
      {st ? (
        <>
          <div className="num display text-[52px] leading-none mt-2">{days}</div>
          <div className="text-[13px] text-mute mt-1">Mejor racha {bestStreak(st)} · recaídas {st.lapses.length}</div>
          <p className="text-[14px] text-[#d8d8dc] leading-snug mt-3">{sobrietyMessage(days, st.lapses.length)}</p>
          <Button size="sm" variant="secondary" className="mt-4" onClick={() => setSheet('lapse')}>He consumido</Button>
        </>
      ) : (
        <><p className="text-[14px] text-mute mt-2">Sin contador.</p><Button size="sm" className="mt-3" onClick={() => setSheet('start')}>Empezar contador</Button></>
      )}
      <Sheet open={sheet === 'start'} onClose={() => setSheet(null)} title={`${SUBSTANCE_LABEL[s]}: empezar`}>
        <p className="text-mute leading-relaxed">¿Cuántos días llevas sin consumir?</p>
        <input inputMode="numeric" value={ago} onChange={(e) => setAgo(e.target.value.replace(/\D/g, ''))} aria-label="Días sin consumir" className="mt-4 w-full bg-s1 rounded-2xl px-4 h-14 text-[24px] font-bold" />
        <Button className="w-full mt-4" onClick={() => { c.startClean(s, Number(ago) || 0); setSheet(null) }}>EMPEZAR</Button>
      </Sheet>
      <Sheet open={sheet === 'lapse'} onClose={() => setSheet(null)} title="Registrar recaída">
        <p className="text-mute leading-relaxed">El contador vuelve a 0. Tu mejor racha ({bestStreak(st)} días) se guarda.</p>
        <div className="mt-5 flex gap-2"><Button variant="secondary" className="flex-1" onClick={() => setSheet(null)}>Cancelar</Button><Button className="flex-1" onClick={() => { c.relapse(s); setSheet(null) }}>Registrar</Button></div>
      </Sheet>
    </div>
  )
}

function HealthPanel() {
  const c = useCoach()
  return (
    <div className="scroll h-full pb-10"><div className="px-5 pt-3 space-y-6">
      <div className="bg-s1 rounded-[22px] p-5 text-[15px] leading-snug space-y-2">
        <p><b>La app no es médico.</b></p>
        <p className="text-[#d8d8dc]">Si algo de tu reconocimiento está fuera de rango, consúltalo con tu médico. Mientras, sin esfuerzos máximos ni fallo.</p>
      </div>
      <div>
        <Label>Cómo distinguirlo</Label>
        <ul className="mt-3 space-y-3 text-[15px] leading-snug">
          <li><b>Normal:</b> <span className="text-mute">cansancio y agujetas que mejoran en 2-3 días.</span></li>
          <li><b className="text-[#f5c451]">Demasiada fatiga:</b> <span className="text-mute">mal sueño varios días, sin energía. Baja el volumen.</span></li>
          <li><b className="text-danger">Alarma:</b> <span className="text-mute">dolor de pecho, mareo, falta de aire, piel amarilla. No entrenes y ve al médico (112 si es grave).</span></li>
        </ul>
      </div>
      <div>
        <Label>Mis notas de salud (solo en este iPhone)</Label>
        <TextArea value={c.healthNotes ?? ''} onChange={c.setHealthNotes} placeholder="Analíticas, citas, lesiones…" />
      </div>
    </div></div>
  )
}
