/**
 * Pruebas de aptitud física de Policía Nacional (Escala Básica) — HOMBRES.
 * Fuente: Resolución de 31 de julio de 2025 (BOE núm. 192, de 11/08/2025; BOE-A-2025-16610), Anexo II.
 * Es la convocatoria vigente en el momento de escribir esto. La de 2027 puede cambiar marcas o pruebas:
 * cuando se publique hay que contrastarla y actualizar este archivo (no se infieren valores).
 * Reglas del BOE: cada ejercicio puntúa de 0 a 10; 0 puntos en cualquiera elimina;
 * la nota es la media aritmética y hace falta al menos 5 para aprobar.
 */
import type { PoliceTest } from '../types'

export const POLICE_SOURCE = {
  convocatoria: 'Convocatoria 2025 (Escala Básica)',
  boe: 'BOE-A-2025-16610',
  url: 'https://www.boe.es/diario_boe/txt.php?id=BOE-A-2025-16610',
  note: 'Marcas de la convocatoria 2025. La convocatoria 2027 puede modificarlas: verifícalas cuando se publique.',
}

export interface TestDef {
  id: PoliceTest
  name: string
  short: string
  unit: 'seg' | 'rep' | 'min:seg'
  /** true: menos es mejor */
  lowerIsBetter: boolean
  /** Descripción oficial resumida */
  what: string
  rules: string[]
  /** Marca para obtener 1..10 puntos: tiempo máximo (menor/igual) o repeticiones mínimas */
  thresholds: number[]
  /** Marca que elimina (0 puntos) */
  eliminates: string
  decimals: number
}

export const TESTS: TestDef[] = [
  {
    id: 'agility', name: 'Circuito de agilidad', short: 'Agilidad', unit: 'seg', lowerIsBetter: true, decimals: 1,
    what: 'Recorrido con vallas (por encima y por debajo). Un solo intento; segundo solo si el primero es nulo.',
    rules: ['Se cuenta hasta tocar el suelo tras superar la última valla con todo el cuerpo.', 'Es nulo si derribas o te apoyas en un elemento, o cambias el recorrido.', 'Calzado deportivo obligatorio.'],
    thresholds: [11.6, 11.4, 11.2, 10.9, 10.5, 10.1, 9.7, 9.3, 8.8, 8.2],
    eliminates: '11,7 s o más',
  },
  {
    id: 'pullups', name: 'Dominadas', short: 'Dominadas', unit: 'rep', lowerIsBetter: false, decimals: 0,
    what: 'Máximo de dominadas con agarre prono, brazos extendidos al empezar y barbilla claramente por encima de la barra. Un intento.',
    rules: ['Sin balanceos ni impulso; cuerpo extendido (se permite cruzar las piernas).', 'Pausa mínima entre repeticiones y máximo 5 s colgado entre repeticiones.', 'Sin guantes ni sustancias que mejoren el agarre.'],
    thresholds: [5, 6, 7, 8, 10, 12, 14, 15, 16, 17],
    eliminates: '0 a 4 dominadas',
  },
  {
    id: 'run1000', name: 'Carrera de 1.000 m', short: '1.000 m', unit: 'min:seg', lowerIsBetter: true, decimals: 0,
    what: 'Carrera de 1.000 m en grupo, superficie lisa, plana y dura. Un solo intento; sin zapatillas de clavos.',
    rules: ['Salir de la zona de carrera supone la exclusión.', 'Tiempo en minutos y segundos.'],
    thresholds: [228, 222, 216, 210, 204, 198, 192, 186, 180, 174],
    eliminates: '3:49 o más',
  },
]

export const testById = (id: PoliceTest) => TESTS.find((t) => t.id === id)!

/** Puntos (0-10) de una marca según la tabla oficial. */
export function pointsFor(test: PoliceTest, value: number): number {
  const t = testById(test)
  let p = 0
  t.thresholds.forEach((th, i) => { if (t.lowerIsBetter ? value <= th : value >= th) p = i + 1 })
  return p
}

/** Marca necesaria para llegar a `points` (1-10). */
export const markForPoints = (test: PoliceTest, points: number): number => testById(test).thresholds[Math.min(10, Math.max(1, points)) - 1]

export function formatMark(test: PoliceTest, v: number | undefined): string {
  if (v === undefined) return '—'
  if (test === 'run1000') return `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, '0')}`
  if (test === 'agility') return `${v.toFixed(1).replace('.', ',')} s`
  return `${v} rep`
}

/** Convierte "3:45" / "225" a segundos; "10,5" a 10.5. */
export function parseMark(test: PoliceTest, raw: string): number | undefined {
  const s = raw.trim().replace(',', '.')
  if (!s) return undefined
  if (test === 'run1000') {
    const m = s.match(/^(\d{1,2})[:.](\d{1,2})$/)
    if (m) return +m[1] * 60 + +m[2]
    const n = Number(s)
    return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined
  }
  const n = Number(s)
  return Number.isFinite(n) && n > 0 ? (test === 'pullups' ? Math.round(n) : Math.round(n * 10) / 10) : undefined
}

// ───────── Fases de preparación ─────────
export interface Phase {
  n: number
  name: string
  weeks: [number, number]
  goal: string
  focus: string[]
  /** Criterios de paso (se comprueban con tus datos o los confirmas tú) */
  exit: string[]
}

export const PHASES: Phase[] = [
  { n: 1, name: 'Adaptación', weeks: [4, 6], goal: 'Crear el hábito y una base segura. Cargas que dejan 3-4 repeticiones en reserva.',
    focus: ['3 sesiones/semana de unos 45 min', 'Técnica de dominada: colgarse, retracción escapular, negativas y asistidas', 'Carrera continua suave (conversacional), sin buscar ritmo', 'Movilidad de cadera, hombro y columna torácica (trabajas sentado)'],
    exit: ['Al menos 80 % de las sesiones planificadas durante 4 semanas seguidas', 'Sueño y energía registrados la mayoría de los días', 'Seguimiento médico pendiente de tu último reconocimiento realizado'] },
  { n: 2, name: 'Fuerza y resistencia', weeks: [8, 12], goal: 'Subir la fuerza relativa y la base aeróbica con progresión gradual.',
    focus: ['Tracción y empuje con carga progresiva (doble progresión)', 'Dominadas: series submáximas y lastre ligero cuando supere 8', 'Rodajes de 20-30 min y una sesión de series cortas por semana', 'Descarga cada 4-6 semanas'],
    exit: ['Dominadas: al menos 6 con técnica oficial', '1.000 m medido (simulacro) por debajo de 4:30', 'Sin señales de alarma en las últimas 2 semanas'] },
  { n: 3, name: 'Específica de pruebas', weeks: [6, 8], goal: 'Practicar las tres pruebas con su reglamento exacto.',
    focus: ['Circuito de agilidad con vallas reales cada 1-2 semanas', 'Dominadas con las reglas del BOE (sin impulso, pausa)', '1.000 m a ritmo objetivo y series de 200-400 m', 'Una sola sesión intensa de pruebas por semana'],
    exit: ['Las tres pruebas medidas en simulacro y ninguna a 0 puntos', 'Media de simulacro ≥ 5'] },
  { n: 4, name: 'Mejora de marcas', weeks: [8, 12], goal: 'Subir puntos en la prueba más barata de mejorar, sin sacrificar recuperación.',
    focus: ['Priorizar la prueba con mayor margen por punto', 'Variantes de fuerza y velocidad (saltos, sprints cortos)', 'Simulacro completo cada 2-3 semanas'],
    exit: ['Media de simulacro ≥ puntuación objetivo en dos simulacros seguidos'] },
  { n: 5, name: 'Preparación final', weeks: [3, 4], goal: 'Llegar fresco: mantener, afinar y reducir volumen.',
    focus: ['Reducir volumen un 30-50 % manteniendo la intensidad', 'Dormir y comer con regularidad', 'Ensayo de la jornada: calzado, horarios, calentamiento'],
    exit: ['Día del examen'] },
]

export const phaseByN = (n: number) => PHASES.find((p) => p.n === n) ?? PHASES[0]
