import { Header } from '../../../shared/components/ui'
import { PoliceBody } from './PoliceProgram'

/** Pestaña Policía: la nota, las 3 pruebas y la fase. */
export function PoliceTab() {
  return (
    <div className="h-full flex flex-col">
      <Header title="Policía" large />
      <PoliceBody />
    </div>
  )
}
