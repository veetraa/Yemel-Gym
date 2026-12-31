import type { Tab } from '../../nav'

/** Fondo: negro profundo con un halo de color muy suave arriba, distinto por sección. Todo CSS, sin imágenes. */
type Key = Tab | 'welcome'
const TINT: Record<Key, string> = {
  home: 'rgba(255,106,31,.16)',
  gym: 'rgba(255,106,31,.14)',
  police: 'rgba(255,106,31,.14)',
  profile: 'rgba(91,184,255,.10)',
  welcome: 'rgba(255,106,31,.22)',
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
