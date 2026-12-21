/**
 * TRAINING — raíz de entrenamiento: programas, sesión de hoy, rutinas, ejercicios, pesos y combate.
 * Compone las secciones Gym y Combat (que siguen siendo independientes entre sí) y los programas de Coach.
 */
import { Header } from '../../shared/components/ui'
import { SubTabs } from '../../shared/components/SubTabs'
import { useNav } from '../../nav'
import { useStore } from '../../store'
import { CombatRoot } from '../combat/routes'
import { ProgramsPanel } from '../coach/screens/Programs'
import { LibraryPanel } from '../gym/screens/Library'
import { LoadsPanel } from '../gym/screens/Loads'
import { RoutinesPanel } from '../gym/screens/Routines'
import { Picker, Workout } from '../gym/screens/Train'
import { WeekPanel } from './WeekPanel'
import { HistoryPanel } from './HistoryPanel'

const SUBS = [
  { key: 'today', label: 'Hoy' },
  { key: 'programs', label: 'Programas' },
  { key: 'week', label: 'Semana' },
  { key: 'routines', label: 'Rutinas' },
  { key: 'library', label: 'Ejercicios' },
  { key: 'loads', label: 'Pesos' },
  { key: 'combat', label: 'Combate' },
  { key: 'history', label: 'Historial' },
]

export function TrainingRoot() {
  const { active } = useStore()
  const { sub, setSub } = useNav()
  const key = sub.gym ?? 'today'
  if (active) return <Workout />
  return (
    <div className="h-full flex flex-col">
      <Header title="Training" large />
      <SubTabs id="training" items={SUBS} value={key} onChange={(k) => setSub('gym', k)} />
      <div className="flex-1 min-h-0 relative">
        <div className="absolute inset-0">
          {key === 'today' && <Picker />}
          {key === 'programs' && <ProgramsPanel />}
          {key === 'week' && <WeekPanel />}
          {key === 'routines' && <RoutinesPanel />}
          {key === 'library' && <LibraryPanel />}
          {key === 'loads' && <LoadsPanel />}
          {key === 'combat' && <CombatRoot embedded />}
          {key === 'history' && <HistoryPanel />}
        </div>
      </div>
    </div>
  )
}
