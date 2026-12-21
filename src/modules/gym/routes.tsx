/** Rutas del módulo GYM (musculación). La raíz con pestañas vive en modules/training. */
import { ImportScreen } from '../../shared/screens/ImportScreen'
import type { Screen } from '../../nav'
import { ExerciseDetail } from './screens/Library'
import { LoadsDetail } from './screens/Loads'
import { RoutineDetail } from './screens/RoutineDetail'
import { RoutineEditorScreen } from './screens/RoutineEditorScreen'
import { SessionDetail, SummaryScreen } from './screens/SessionDetail'

export function renderGymScreen(s: Screen) {
  switch (s.name) {
    case 'gym.routine': return <RoutineDetail id={s.id} />
    case 'gym.editRoutine': return <RoutineEditorScreen id={s.id} />
    case 'gym.import': return <ImportScreen scope="gym" />
    case 'gym.exercise': return <ExerciseDetail id={s.id} />
    case 'gym.session': return <SessionDetail id={s.id} />
    case 'gym.summary': return <SummaryScreen id={s.id} />
    case 'gym.loads': return <LoadsDetail keyId={s.key} />
  }
  return null
}
