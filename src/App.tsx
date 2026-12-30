import { AnimatePresence, motion } from 'framer-motion'
import { Suspense, lazy, useEffect } from 'react'
import { Ambient } from './shared/components/Ambient'
import { Icon } from './shared/components/Icon'
import { Welcome } from './shared/screens/Welcome'
import { useNav, type Screen, type Tab } from './nav'
import { useStore } from './store'
import { HomeScreen } from './modules/home/screens/Home'
import { renderGymScreen } from './modules/gym/routes'
import { TrainingRoot } from './modules/training/routes'
import { renderCombatScreen } from './modules/combat/routes'
import { PhilosophyRoot, renderPhilosophyScreen } from './modules/philosophy/routes'
import { RecoveryScreen } from './modules/recovery/screens/Recovery'
import { PoliceTab } from './modules/coach/screens/PoliceTab'
import { PoliceProgram } from './modules/coach/screens/PoliceProgram'
import { HybridProgram } from './modules/coach/screens/HybridProgram'
import { ProgressScreen } from './modules/progress/screens/Progress'
import { ProfileScreen } from './modules/profile/screens/Profile'
import { ImportScreen } from './shared/screens/ImportScreen'
import { WeekOverview } from './shared/screens/WeekOverview'
import { MobilityScreen } from './shared/screens/Mobility'

const RoutesScreen = lazy(() => import('./modules/routes/screens/RoutesScreen').then((m) => ({ default: m.RoutesScreen })))
const RunScreen = lazy(() => import('./modules/routes/run/RunScreen').then((m) => ({ default: m.RunScreen })))

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'home', label: 'Inicio', icon: 'home' },
  { id: 'gym', label: 'Entrenar', icon: 'gym' },
  { id: 'police', label: 'Policía', icon: 'trophy' },
  { id: 'profile', label: 'Perfil', icon: 'user' },
]

/** Cada módulo renderiza solo sus rutas (prefijo `gym.`, `combat.`, `philo.`). */
function renderScreen(s: Screen, pop: () => void) {
  if (s.name.startsWith('gym.')) return renderGymScreen(s)
  if (s.name.startsWith('combat.')) return renderCombatScreen(s)
  if (s.name.startsWith('philo.')) return renderPhilosophyScreen(s)
  switch (s.name) {
    case 'shared.week': return <WeekOverview />
    case 'shared.mobility': return <MobilityScreen />
    case 'more.progress': return <ProgressScreen onBack={pop} />
    case 'more.recovery': return <RecoveryScreen onBack={pop} />
    case 'more.philosophy': return <PhilosophyRoot onBack={pop} />
    case 'coach.police': return <PoliceProgram />
    case 'coach.hybrid': return <HybridProgram />
    case 'routes.home': return <Suspense fallback={<div className="h-full" />}><RoutesScreen /></Suspense>
    case 'routes.run': return <Suspense fallback={<div className="h-full" />}><RunScreen routeId={s.routeId} mode={s.mode} /></Suspense>
    case 'profile.hybridImport': return <ImportScreen scope="hybrid" />
  }
  return null
}

export default function App() {
  const { ready, active, toast, settings } = useStore()
  const { tab, setTab, stack, pop } = useNav()
  const top = stack[stack.length - 1]

  useEffect(() => {
    // Evita el "rubber band" del documento en iOS
    const prevent = (e: TouchEvent) => {
      if ((e.target as HTMLElement).closest('.scroll, textarea, input')) return
      e.preventDefault()
    }
    document.addEventListener('touchmove', prevent, { passive: false })
    return () => document.removeEventListener('touchmove', prevent)
  }, [])

  if (!ready) return <div className="fixed inset-0 bg-bg" />

  return (
    <div className="fixed inset-0 overflow-hidden">
      <Ambient tab={tab} photo={settings.bgPhoto} />
      <div className="relative z-10 h-full flex flex-col">
      <main className="flex-1 min-h-0 relative">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} className="absolute inset-0">
            {tab === 'home' && <HomeScreen />}
            {tab === 'gym' && <TrainingRoot />}
            {tab === 'police' && <PoliceTab />}
            {tab === 'profile' && <ProfileScreen />}
          </motion.div>
        </AnimatePresence>

        <AnimatePresence>
          {top && (
            <motion.div key={stack.length + top.name + ('id' in top ? top.id : '')} initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 34, stiffness: 340 }} className="absolute inset-0 z-30 overflow-hidden bg-bg shadow-[-20px_0_40px_rgba(0,0,0,.5)]">
              <Ambient tab={tab} photo={settings.bgPhoto} />
              <div className="relative h-full">{renderScreen(top, pop)}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <nav aria-label="Navegación principal" className="shrink-0 z-40 glass-strong border-t border-line pb-[max(env(safe-area-inset-bottom),6px)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <div className="flex h-[58px]">
          {TABS.map((t) => {
            const on = tab === t.id
            return (
              <button key={t.id} onClick={() => setTab(t.id)} aria-label={t.label} aria-current={on ? 'page' : undefined} className={`relative flex-1 min-w-0 flex flex-col items-center justify-center gap-[3px] transition-colors active:scale-95 ${on ? 'text-glow' : 'text-white/50'}`}>
                {on && <motion.span layoutId="tabbar" transition={{ type: 'spring', stiffness: 500, damping: 40 }} className="absolute top-0 h-[2.5px] w-7 rounded-full bg-glow" />}
                <span className="relative">
                  <Icon name={t.icon} size={23} stroke={on ? 2.1 : 1.7} />
                  {t.id === 'gym' && active && <span className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full bg-glow animate-pulse" />}
                </span>
                <span className="relative text-[10px] font-semibold leading-none">{t.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
      </div>

      <AnimatePresence>{settings.welcomed === false && <Welcome key="welcome" />}</AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }}
            className="fixed left-1/2 -translate-x-1/2 bottom-[100px] z-[80] bg-white text-black text-[14px] font-semibold px-5 py-3 rounded-full shadow-2xl max-w-[88vw] text-center">
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
