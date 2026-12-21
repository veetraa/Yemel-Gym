import type { Tab } from '../../nav'

/** Fondo: negro profundo con un halo de color muy suave arriba, distinto por sección. Todo CSS, sin imágenes. */
type Key = Tab | 'welcome'
const TINT: Record<Key, string> = {
  home: 'rgba(76,195,255,.20)',
  gym: 'rgba(76,150,255,.20)',
  progress: 'rgba(150,130,255,.17)',
  recovery: 'rgba(70,220,190,.16)',
  philosophy: 'rgba(255,196,120,.15)',
  profile: 'rgba(180,200,230,.12)',
  welcome: 'rgba(76,195,255,.26)',
}

export function Ambient({ tab, photo }: { tab: Key; photo?: string; strong?: boolean }) {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden pointer-events-none bg-bg">
      {photo ? (
        <>
          <img src={photo} alt="" className="absolute inset-0 w-full h-full object-cover scale-110" style={{ filter: 'blur(6px) saturate(1.05)' }} />
          <div className="absolute inset-0 bg-black/70" />
        </>
      ) : (
        (Object.keys(TINT) as Key[]).map((k) => (
          <div key={k} className="absolute inset-0 transition-opacity duration-700" style={{ opacity: k === tab ? 1 : 0, background: `radial-gradient(90% 38% at 50% -8%, ${TINT[k]}, transparent 72%)` }} />
        ))
      )}
    </div>
  )
}
