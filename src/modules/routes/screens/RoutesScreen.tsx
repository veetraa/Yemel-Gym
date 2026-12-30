/** Rutas de carrera en Melilla: genera circuitos sobre el grafo local y los muestra en un mapa. Nada se sube ni se guarda sin pedirlo. */
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Seg } from '../../../shared/components/fields'
import { Button, Header, Row, Sheet, Toggle } from '../../../shared/components/ui'
import { uid } from '../../../shared/lib/utils'
import { useNav } from '../../../nav'
import { useStore } from '../../../store'
import { buildNetwork, nearestNode, type Network } from '../generator/network'
import { generateRoutes, type GenResult, type Prefs, type Route } from '../generator/generate'
import type { LL } from '../graph/geo'
import { addSaved, loadSaved, removeSaved, setValidated, type SavedRoute } from '../savedRoutes'

const CENTRE: LL = [35.2923, -2.9381]
const BOUNDS: L.LatLngBoundsExpression = [[35.265, -2.975], [35.335, -2.905]]
const fmtKm = (km: number) => km.toFixed(2).replace('.', ',')

export function RoutesScreen() {
  const { pop, push } = useNav()
  const { showToast } = useStore()
  const mapEl = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const [net, setNet] = useState<Network | null>(null)
  const [err, setErr] = useState('')
  const [start, setStart] = useState<LL>(CENTRE)
  const [km, setKm] = useState('5')
  const [shape, setShape] = useState('loop')
  const [prefs, setPrefs] = useState<Prefs>({ preferPaved: true, preferLit: false, avoidService: true })
  const [res, setRes] = useState<GenResult | null>(null)
  const [sel, setSel] = useState(0)
  const [seed, setSeed] = useState(1)
  const [saved, setSaved] = useState<SavedRoute[]>(() => loadSaved(localStorage))
  const [list, setList] = useState(false)
  const routes: Route[] = res?.ok ? res.routes : []

  useEffect(() => {
    let off = false
    fetch(`${import.meta.env.BASE_URL}data/melilla/graph.json`).then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then((g) => { if (!off) setNet(buildNetwork(g)) }).catch(() => { if (!off) setErr('No se pudo cargar el mapa de calles. Ábrelo una vez con conexión.') })
    return () => { off = true }
  }, [])

  useEffect(() => {
    if (!mapEl.current || map.current) return
    const m = L.map(mapEl.current, { zoomControl: false, maxBounds: BOUNDS, minZoom: 12, maxZoom: 18 }).setView(CENTRE, 14)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(m)
    layer.current = L.layerGroup().addTo(m)
    m.on('click', (e: L.LeafletMouseEvent) => { setStart([e.latlng.lat, e.latlng.lng]); setRes(null) })
    map.current = m
    return () => { m.remove(); map.current = null }
  }, [])

  // Dibujo: salida y rutas
  useEffect(() => {
    const g = layer.current; if (!g) return
    g.clearLayers()
    routes.forEach((r, i) => { if (i !== sel) L.polyline(r.coords, { color: '#8a97a6', weight: 4, opacity: 0.6 }).addTo(g).on('click', () => setSel(i)) })
    const r = routes[sel]
    if (r) { const pl = L.polyline(r.coords, { color: '#ff6a1f', weight: 6, opacity: 0.95 }).addTo(g); map.current?.fitBounds(pl.getBounds(), { padding: [30, 30] }) }
    L.circleMarker(start, { radius: 9, color: '#fff', weight: 3, fillColor: '#ff6a1f', fillOpacity: 1 }).addTo(g)
  }, [routes, sel, start])

  const snapped = useMemo(() => (net ? nearestNode(net, start).distM : 0), [net, start])

  const generate = (nextSeed = seed) => {
    if (!net) return
    setRes(generateRoutes(net, { start, targetKm: Number(km), shape: shape === 'back' ? 'out-and-back' : 'loop', prefs, seed: nextSeed }))
    setSel(0)
  }
  const locate = () => {
    if (!navigator.geolocation) return showToast('Tu navegador no da ubicación')
    // Una sola lectura, solo al pulsar. No se guarda ni se envía.
    navigator.geolocation.getCurrentPosition(
      (p) => { const ll: LL = [p.coords.latitude, p.coords.longitude]; setStart(ll); setRes(null); map.current?.setView(ll, 15) },
      () => showToast('No pude obtener tu ubicación. Toca el mapa para elegir la salida.'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 })
  }
  const r = routes[sel]
  const saveCurrent = () => {
    if (!r) return
    setSaved(addSaved(localStorage, { id: uid(), name: `${r.shape === 'loop' ? 'Circuito' : 'Ida y vuelta'} ${fmtKm(r.stats.km)} km`, createdAt: Date.now(), km: r.stats.km, shape: r.shape, coords: r.coords, status: 'pending' }))
    showToast('Ruta guardada (sin validar)')
  }
  const show = (s: SavedRoute) => { setList(false); layer.current?.clearLayers(); const pl = L.polyline(s.coords, { color: '#ff6a1f', weight: 6 }).addTo(layer.current!); map.current?.fitBounds(pl.getBounds(), { padding: [30, 30] }) }

  return (
    <div className="h-full flex flex-col">
      <Header title="Rutas de carrera" onBack={pop} />
      <div ref={mapEl} className="h-[38%] min-h-[220px] shrink-0 bg-s1" aria-label="Mapa de Melilla" />
      <div className="scroll flex-1 px-6 pb-10 pt-4">
        {err && <div className="bg-danger/15 text-danger rounded-2xl p-3 text-[14px] mb-3">{err}</div>}
        <div className="text-[13px] text-mute">Toca el mapa para elegir la salida{snapped > 60 ? ` · la calle más cercana está a ${Math.round(snapped)} m` : ''}.</div>
        <div className="mt-3 space-y-3">
          <Seg value={km} onChange={setKm} options={[{ v: '1', l: '1 km' }, { v: '3', l: '3 km' }, { v: '5', l: '5 km' }, { v: '8', l: '8 km' }]} />
          <Seg value={shape} onChange={setShape} options={[{ v: 'loop', l: 'Circuito' }, { v: 'back', l: 'Ida y vuelta' }]} />
          <Row><div className="flex-1 font-semibold">Evitar vías de servicio</div><Toggle on={prefs.avoidService} onChange={(v) => setPrefs({ ...prefs, avoidService: v })} /></Row>
          <Row><div className="flex-1 font-semibold">Preferir pavimento</div><Toggle on={prefs.preferPaved} onChange={(v) => setPrefs({ ...prefs, preferPaved: v })} /></Row>
          <Row><div className="flex-1 font-semibold">Preferir tramos iluminados</div><Toggle on={prefs.preferLit} onChange={(v) => setPrefs({ ...prefs, preferLit: v })} /></Row>
        </div>
        <div className="flex gap-2 mt-4">
          <Button className="flex-1" disabled={!net} onClick={() => { const s = seed + 1; setSeed(s); generate(s) }}>{res ? 'Otras rutas' : 'Generar'}</Button>
          <Button variant="secondary" onClick={locate}>Mi ubicación</Button>
        </div>
        <p className="text-[12px] text-dim mt-2">«Mi ubicación» se lee una vez al pulsar. No se guarda ni se envía.</p>

        {res && !res.ok && <div className="mt-4 bg-s1 rounded-2xl p-4 text-[14px]">{res.reason === 'start-too-far' ? 'Ahí no hay calles transitables cerca (mar, frontera o zona excluida). Elige otra salida.' : 'No encontré una ruta con esa distancia desde ahí. Prueba otra distancia o salida.'}</div>}
        {routes.length > 0 && (
          <div className="mt-4 space-y-2">
            {routes.map((x, i) => (
              <button key={i} onClick={() => setSel(i)} className={`w-full text-left rounded-2xl p-4 ${i === sel ? 'bg-s2 ring-2 ring-glow' : 'bg-s1'}`}>
                <div className="font-bold text-[17px]">{fmtKm(x.stats.km)} km</div>
                <div className="text-[13px] text-mute mt-0.5">{x.stats.turns} giros · {x.stats.repeatedPct > 5 && x.shape === 'loop' ? `${Math.round(x.stats.repeatedPct)} % repetido · ` : ''}{x.stats.pavedPct} % pavimento conocido · {x.stats.litPct} % iluminado conocido{x.stats.servicePct > 0 ? ` · ${x.stats.servicePct} % servicio` : ''}</div>
              </button>
            ))}
            <div className="text-[12.5px] text-[#f5c451] leading-snug">Sin validar sobre el terreno. Estar en OpenStreetMap no significa que sea seguro: recórrela primero andando y respeta señales, tráfico y recintos cerrados.</div>
            <Button variant="secondary" className="w-full" onClick={saveCurrent}>Guardar esta ruta</Button>
          </div>
        )}
        {saved.length > 0 && <Button variant="ghost" className="w-full mt-2" onClick={() => setList(true)}>Mis rutas guardadas ({saved.length})</Button>}
        <p className="text-[11.5px] text-dim mt-5">Datos de calles © OpenStreetMap contributors (ODbL). Mapa de OpenStreetMap. Sin desnivel: OSM casi no lo trae.</p>
      </div>

      <Sheet open={list} onClose={() => setList(false)} title="Mis rutas">
        <div className="space-y-2">
          {saved.map((s) => (
            <div key={s.id} className="bg-s1 rounded-2xl p-4">
              <div className="font-semibold">{s.name}</div>
              <div className="text-[13px] mt-0.5 text-mute">{s.status === 'validated' ? `Validada por ti el ${new Date(s.validatedAt ?? 0).toLocaleDateString('es-ES')}` : 'Sin validar'}</div>
              <div className="flex gap-2 mt-3">
                <Button size="sm" className="flex-1" onClick={() => show(s)}>Ver</Button>
                <Button size="sm" className="flex-1" onClick={() => { setList(false); push({ name: 'routes.run', routeId: s.id }) }}>Correr</Button>
                <Button size="sm" variant="secondary" className="flex-1" onClick={() => setSaved(setValidated(localStorage, s.id, s.status !== 'validated'))}>{s.status === 'validated' ? 'Quitar validada' : 'La he recorrido'}</Button>
                <Button size="sm" variant="ghost" onClick={() => { setSaved(removeSaved(localStorage, s.id)); if (saved.length <= 1) setList(false) }}>Borrar</Button>
              </div>
            </div>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
