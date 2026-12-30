/** Cuándo recordar la copia de seguridad: hay datos que perder y hace tiempo que no se hace. Puro. */
export const BACKUP_EVERY_DAYS = 14
export const SNOOZE_DAYS = 3
const DAY = 86400000

export interface BackupState {
  lastBackupAt?: number
  snoozedUntil?: number
  /** nº de registros del usuario (entrenos, actividades, pesos, marcas…) */
  records: number
  now: number
}

export function backupReminder(s: BackupState): { due: boolean; neverDone: boolean; days?: number } {
  const neverDone = s.lastBackupAt === undefined
  const days = neverDone ? undefined : Math.floor((s.now - s.lastBackupAt!) / DAY)
  // Con muy pocos datos no molesta: no hay nada importante que perder
  if (s.records < 3) return { due: false, neverDone, days }
  if (s.snoozedUntil !== undefined && s.now < s.snoozedUntil) return { due: false, neverDone, days }
  return { due: neverDone || (days ?? 0) >= BACKUP_EVERY_DAYS, neverDone, days }
}
export const snoozeUntil = (now: number) => now + SNOOZE_DAYS * DAY
