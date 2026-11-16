import { requireUser } from './repository'
import type { Collections, Settings } from './models'
import { readData, readSettings } from './repository'
import { isCollection, isSettings, KEYS, saveData } from './storage'

const COLLECTION_KEYS = ['units', 'rooms', 'professionals', 'schedules', 'financial', 'conveniences'] as const
const FORMAT = 'attento-local-backup'
const VERSION = 1

export type BackupFile = {
  format: typeof FORMAT
  version: typeof VERSION
  exportedAt: string
  data: Collections
  settings: Settings
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isBackupFile(value: unknown): value is BackupFile {
  if (!isRecord(value) || value.format !== FORMAT || value.version !== VERSION ||
      typeof value.exportedAt !== 'string' || !Number.isFinite(Date.parse(value.exportedAt)) ||
      !isRecord(value.data) || !isSettings(value.settings)) return false
  const data = value.data
  return COLLECTION_KEYS.every(key => isCollection(key, data[key]))
}

export function createBackup(): BackupFile {
  requireUser(true)
  const data = readData()
  return { format: FORMAT, version: VERSION, exportedAt: new Date().toISOString(), data, settings: readSettings() }
}

export function parseBackup(text: string): BackupFile {
  let value: unknown
  try { value = JSON.parse(text) }
  catch { throw new Error('O arquivo selecionado não contém JSON válido.') }
  if (!isBackupFile(value)) throw new Error('O arquivo não é um backup Attento válido ou contém dados incompatíveis.')
  return value
}

function mergeById<T extends { id: string }>(current: T[], imported: T[]): T[] {
  const merged = [...current]
  const indexById = new Map(merged.map((item, index) => [item.id, index]))
  for (const item of imported) {
    const index = indexById.get(item.id)
    if (index === undefined) {
      indexById.set(item.id, merged.length)
      merged.push(item)
    } else {
      merged[index] = item
    }
  }
  return merged
}

export function mergeBackup(input: unknown) {
  requireUser(true)
  if (!isBackupFile(input)) throw new Error('O backup precisa ser validado antes da importação.')
  const current = readData()
  const settings = { ...readSettings(), ...input.settings }
  const merged: Collections = {
    units: mergeById(current.units, input.data.units),
    rooms: mergeById(current.rooms, input.data.rooms),
    professionals: mergeById(current.professionals, input.data.professionals),
    schedules: mergeById(current.schedules, input.data.schedules),
    financial: mergeById(current.financial, input.data.financial),
    conveniences: mergeById(current.conveniences, input.data.conveniences),
  }
  const keys = [...COLLECTION_KEYS.map(key => KEYS[key]), KEYS.settings]
  const previous = new Map(keys.map(key => [key, localStorage.getItem(key)]))
  try {
    for (const key of COLLECTION_KEYS) saveData(KEYS[key], merged[key])
    saveData(KEYS.settings, settings)
  } catch (failure) {
    const rollbackErrors: string[] = []
    for (const key of keys) {
      try {
        const value = previous.get(key)
        if (value === null || value === undefined) localStorage.removeItem(key)
        else localStorage.setItem(key, value)
      } catch {
        rollbackErrors.push(key)
      }
    }
    if (rollbackErrors.length) {
      const cause = failure instanceof Error ? failure.message : 'Falha desconhecida.'
      throw new Error(`A importação falhou (${cause}) e não foi possível restaurar todas as coleções: ${rollbackErrors.join(', ')}.`)
    }
    throw failure
  }
}

export function backupRecordCount(backup: BackupFile) {
  return COLLECTION_KEYS.reduce((count, key) => count + backup.data[key].length, 0)
}

export function downloadBackup() {
  const content = JSON.stringify(createBackup(), null, 2)
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `attento-backup-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(link)
  try { link.click() } finally { link.remove(); URL.revokeObjectURL(url) }
}
