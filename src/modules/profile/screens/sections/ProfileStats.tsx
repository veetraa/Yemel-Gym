/** Resumen del perfil: entrenos, semanas seguidas, trofeos, semana actual y calendario del mes. Todo calculado con lo registrado. */
import { useMemo, useState } from 'react'
import { Icon } from '../../../../shared/components/Icon'
import { Sheet } from '../../../../shared/components/ui'
import { bestWeekStreak, monthGrid, trophiesOf, weekStreak, weekTotals, workoutsOf } from '../../../../shared/services/progressStats'
import { useStore } from '../../../../store'

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export function ProfileStats() {
  const { sessions, activities } = useStore()
  const [trophies, setTrophies] = useState(false)
  const now = new Date()
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() })
  const ws = useMemo(() => workoutsOf(sessions, activities), [sessions, activities])
  const streak = weekStreak(ws), best = bestWeekStreak(ws), week = weekTotals(ws)
  const list = trophiesOf(ws), won = list.filter((t) => t.earned).length
  const grid = monthGrid(ym.y, ym.m, ws)
  const today = now.getFullYear() === ym.y && now.getMonth() === ym.m ? now.getDate() : -1
  const shift = (d: number) => setYm(({ y, m }) => { const n = new Date(y, m + d, 1); return { y: n.getFullYear(), m: n.getMonth() } })
  const monthCount = grid.filter((c) => c?.done).length
  const next = list.find((t) => !t.earned)

  return (
    <div className="mt-5">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div><div className="num display text-[30px]">{ws.length}</div><div className="text-[12.5px] text-mute">entrenos</div></div>
        <div><div className="num display text-[30px]">{streak}</div><div className="text-[12.5px] text-mute">semanas seguidas</div></div>
        <button onClick={() => setTrophies(true)} className="active:opacity-70"><div className="num display text-[30px] text-glow">{won}</div><div className="text-[12.5px] text-mute">trofeos</div></button>
      </div>
      <button onClick={() => setTrophies(true)} className="w-full mt-3 flex items-center gap-3 text-left text-[13.5px] text-mute leading-snug">
        <span className="flex-1">{next ? `Siguiente trofeo: ${next.title}. ${next.how}.` : 'Tienes todos los trofeos.'}</span><Icon name="chev" size={16} className="text-dim" />
      </button>

      <div className="mt-5 flex gap-8">
        <div><div className="text-[12.5px] text-mute">Esta semana</div><div className="num text-[22px] font-bold">{week.count}<span className="text-[13px] text-mute font-medium"> entrenos</span></div></div>
        <div><div className="text-[12.5px] text-mute">Tiempo</div><div className="num text-[22px] font-bold">{week.minutes}<span className="text-[13px] text-mute font-medium"> min</span></div></div>
        {best > streak && <div><div className="text-[12.5px] text-mute">Mejor racha</div><div className="num text-[22px] font-bold">{best}<span className="text-[13px] text-mute font-medium"> sem</span></div></div>}
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between">
          <button aria-label="Mes anterior" onClick={() => shift(-1)} className="w-9 h-9 grid place-items-center text-mute active:text-white"><Icon name="back" size={18} /></button>
          <div className="font-bold first-letter:uppercase">{MONTHS[ym.m]} {ym.y}</div>
          <button aria-label="Mes siguiente" onClick={() => shift(1)} className="w-9 h-9 grid place-items-center text-mute active:text-white rotate-180"><Icon name="back" size={18} /></button>
        </div>
        <div className="text-[13px] text-mute text-center">{monthCount ? `${monthCount} ${monthCount === 1 ? 'día' : 'días'} con entreno` : 'Aún no has entrenado este mes.'}</div>
        <div className="grid grid-cols-7 gap-y-1 mt-3 text-center text-[12px] text-dim">{['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => <div key={d}>{d}</div>)}</div>
        <div className="grid grid-cols-7 gap-y-1 mt-1 text-center">
          {grid.map((c, i) => c ? (
            <div key={i} className="grid place-items-center h-9">
              <span className={`num w-8 h-8 grid place-items-center rounded-full text-[14px] ${c.done ? 'bg-glow text-[#0a0e13] font-bold' : c.day === today ? 'ring-2 ring-glow text-white font-semibold' : 'text-mute'}`}>{c.day}</span>
            </div>
          ) : <div key={i} />)}
        </div>
      </div>

      <Sheet open={trophies} onClose={() => setTrophies(false)} title="Trofeos">
        <p className="text-[13.5px] text-mute mb-3">Se ganan entrenando. Solo cuentan los entrenos que registras.</p>
        <div className="space-y-2">{list.map((t) => (
          <div key={t.id} className={`flex items-center gap-3 rounded-2xl p-3.5 ${t.earned ? 'bg-s2' : 'bg-s1 opacity-60'}`}>
            <span className={`w-9 h-9 rounded-full grid place-items-center ${t.earned ? 'bg-glow text-[#0a0e13]' : 'bg-s3 text-dim'}`}><Icon name="trophy" size={18} /></span>
            <div className="flex-1"><div className="font-semibold">{t.title}</div><div className="text-[12.5px] text-mute">{t.how}</div></div>
            {t.earned && <Icon name="check" size={18} className="text-ok" />}
          </div>
        ))}</div>
      </Sheet>
    </div>
  )
}
