/** Importar entrenos y peso desde Apple Salud (vía un Atajo de iOS que copia un texto). Todo se queda en el dispositivo. */
import { useMemo, useRef, useState } from 'react'
import { Button, Sheet } from './ui'
import { readFileText } from '../lib/files'
import { formatDateShort } from '../lib/utils'
import { parseHealthText, planHealthImport } from '../services/healthImport'
import { useStore } from '../../store'

export function HealthSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { activities, body, addActivity, saveBody, showToast } = useStore()
  const [text, setText] = useState('')
  const [help, setHelp] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const parsed = useMemo(() => (text.trim() ? parseHealthText(text) : undefined), [text])
  const plan = useMemo(() => (parsed ? planHealthImport(parsed, activities, body) : undefined), [parsed, activities, body])
  const count = plan ? plan.activities.length + plan.bodies.length : 0

  const paste = async () => {
    try { const t = await navigator.clipboard.readText(); if (t.trim()) setText(t); else showToast('El portapapeles está vacío') } catch { showToast('No pude leer el portapapeles: pega el texto abajo') }
  }
  const run = () => {
    if (!plan || !count) return
    plan.activities.forEach(addActivity)
    plan.bodies.forEach(saveBody)
    showToast(`Importado: ${plan.activities.length} entrenos${plan.bodies.length ? ` y ${plan.bodies.length} pesos` : ''}`)
    setText(''); onClose()
  }
  const close = () => { setText(''); setHelp(false); onClose() }

  return (
    <Sheet open={open} onClose={close} title="Apple Salud">
      <p className="text-[14.5px] text-mute leading-snug">Trae los entrenos de tu Apple Watch y tu peso. Un Atajo los lee de Salud y los copia; aquí los pegas. No sale nada de tu iPhone.</p>
      <div className="mt-4 flex gap-2">
        <Button onClick={paste} className="flex-1">Pegar de Salud</Button>
        <Button variant="secondary" onClick={() => file.current?.click()} className="flex-1">Elegir archivo</Button>
      </div>
      <input ref={file} type="file" accept=".txt,.json,text/plain,application/json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setText(await readFileText(f)) }} />
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="o pega aquí el texto" rows={3}
        className="mt-3 w-full bg-s1 rounded-2xl p-3 text-[13px] font-mono outline-none resize-none" />

      {plan && parsed && (
        <div className="mt-3 bg-s1 rounded-2xl p-4 text-[14px]">
          {count === 0 ? <div className="text-mute">{parsed.workouts.length + parsed.weights.length === 0 ? 'No he encontrado entrenos ni pesos en ese texto.' : 'Todo eso ya estaba importado.'}</div> : (
            <>
              <div className="font-semibold">{plan.activities.length} entrenos nuevos{plan.bodies.length ? ` · ${plan.bodies.length} pesos` : ''}</div>
              <ul className="mt-2 space-y-1 text-mute">
                {plan.activities.slice(0, 6).map((a) => <li key={a.extId}>{formatDateShort(a.ts)} · {a.sport} · {a.minutes} min{a.distanceKm ? ` · ${a.distanceKm} km` : ''}</li>)}
                {plan.activities.length > 6 && <li>y {plan.activities.length - 6} más…</li>}
              </ul>
            </>
          )}
          {(plan.duplicates > 0 || parsed.ignored > 0) && <div className="mt-2 text-[12.5px] text-dim">{plan.duplicates > 0 && `${plan.duplicates} ya importados. `}{parsed.ignored > 0 && `${parsed.ignored} líneas ignoradas.`}</div>}
          {count > 0 && <div className="mt-2 text-[12.5px] text-dim">El esfuerzo (RPE) no lo mide el reloj: queda en 5 y puedes cambiarlo.</div>}
        </div>
      )}
      {count > 0 && <Button onClick={run} className="w-full mt-3">Importar {count}</Button>}

      <button onClick={() => setHelp(!help)} className="mt-4 text-glow text-[14px] font-semibold">{help ? 'Ocultar' : 'Cómo crear el Atajo'}</button>
      {help && (
        <div className="mt-2 text-[14px] leading-relaxed space-y-3">
          <p>En la app <b>Atajos</b> crea uno nuevo y añade estas acciones, en este orden:</p>
          <ol className="list-decimal pl-5 space-y-2">
            <li><b>Buscar muestras de Salud</b>: tipo <i>Entrenamientos</i>, fecha de inicio <i>en los últimos 7 días</i>, ordenar por fecha de inicio.</li>
            <li><b>Repetir con cada elemento</b>. Dentro, una acción <b>Texto</b> con esta línea (las variables se eligen tocando el cursor):<br />
              <code className="block bg-s1 rounded-lg p-2 mt-1 text-[12.5px] break-all">entreno|Tipo|Fecha de inicio|Duración|Distancia|Energía activa</code>
              Pon <i>Fecha de inicio</i> en formato <b>ISO 8601</b> (acción «Dar formato a fecha»).</li>
            <li>Al salir del bucle, <b>Combinar texto</b> con <i>Nueva línea</i>.</li>
            <li><b>Copiar al portapapeles</b>.</li>
          </ol>
          <p>Para el peso, otra búsqueda de <i>Peso corporal</i> (último) y una línea <code className="bg-s1 rounded px-1">peso|Fecha|Valor</code>.</p>
          <p>Ejecútalo, abre la app y pulsa <b>Pegar de Salud</b>. Puedes automatizarlo en Atajos → Automatización → «Al terminar un entreno», pero la importación siempre la confirmas tú aquí. Un mismo entreno no se importa dos veces.</p>
        </div>
      )}
    </Sheet>
  )
}
