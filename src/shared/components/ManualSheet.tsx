/** Apuntar un entreno a mano: deporte, cuándo, minutos, km y esfuerzo. */
import { useState } from 'react'
import { MultiChips } from './fields'
import { Button, Label, Sheet } from './ui'
import { useStore } from '../../store'

const SPORTS = ['Correr', 'Andar', 'Bici', 'Fuerza', 'Natación', 'Otro']
const WITH_KM = ['Correr', 'Andar', 'Bici', 'Natación']

export function ManualSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addActivity, showToast } = useStore()
  const [sport, setSport] = useState('Correr')
  const [when, setWhen] = useState<'Hoy' | 'Ayer'>('Hoy')
  const [min, setMin] = useState('')
  const [km, setKm] = useState('')
  const [rpe, setRpe] = useState(5)
  const minutes = Math.round(Number(min.replace(',', '.')))
  const dist = Number(km.replace(',', '.'))
  const valid = Number.isFinite(minutes) && minutes >= 1 && minutes <= 600
  const save = () => {
    if (!valid) return
    const ts = Date.now() - (when === 'Ayer' ? 86400000 : 0)
    addActivity({ ts, sport, minutes, rpe, kind: 'other', distanceKm: WITH_KM.includes(sport) && dist > 0 && dist < 500 ? Math.round(dist * 100) / 100 : undefined, note: 'Apuntado a mano' })
    showToast('Entreno guardado'); setMin(''); setKm(''); setRpe(5); onClose()
  }
  const field = 'w-full h-12 rounded-xl bg-s2 px-4 text-[16px] outline-none ring-1 ring-inset ring-white/10 focus:ring-glow'
  return (
    <Sheet open={open} onClose={onClose} title="Apuntar a mano">
      <div className="space-y-4">
        <div><Label>Qué hiciste</Label><div className="mt-2"><MultiChips single options={SPORTS} value={[sport]} onChange={(v) => setSport(v[0] ?? sport)} /></div></div>
        <div><Label>Cuándo</Label><div className="mt-2 flex gap-2">{(['Hoy', 'Ayer'] as const).map((w) => <button key={w} onClick={() => setWhen(w)} aria-pressed={when === w} className={`h-10 px-5 rounded-full text-[14px] font-medium ${when === w ? 'bg-white text-black' : 'bg-s2 text-white/85'}`}>{w}</button>)}</div></div>
        <div className="flex gap-3">
          <div className="flex-1"><Label>Minutos</Label><input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d]/g, ''))} placeholder="30" className={`${field} mt-2`} /></div>
          {WITH_KM.includes(sport) && <div className="flex-1"><Label>Km (opcional)</Label><input inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value.replace(/[^\d.,]/g, ''))} placeholder="5" className={`${field} mt-2`} /></div>}
        </div>
        <div><Label>Esfuerzo (1 suave · 10 máximo)</Label><div className="flex gap-1.5 mt-2 flex-wrap">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <button key={n} onClick={() => setRpe(n)} aria-pressed={rpe === n} className={`w-9 h-9 rounded-full text-[14px] font-semibold ${rpe === n ? 'bg-white text-black' : 'bg-s2 text-mute'}`}>{n}</button>)}</div></div>
        <Button className="w-full" disabled={!valid} onClick={save}>Guardar</Button>
      </div>
    </Sheet>
  )
}
