import type { Collections, Settings } from './models'

export const KEYS = { units: 'app_units', rooms: 'app_rooms', professionals: 'app_professionals', schedules: 'app_schedules', financial: 'app_financial_accounts', conveniences: 'app_conveniences', settings: 'app_settings' }
const SCHEMA_VERSION_KEY = 'app_schema_version'
const CURRENT_SCHEMA_VERSION = 1

type CollectionKey = keyof Collections
type StoredRecord = Record<string, unknown>

const isRecord = (value: unknown): value is StoredRecord => typeof value === 'object' && value !== null && !Array.isArray(value)
const hasString = (record: StoredRecord, key: string) => typeof record[key] === 'string'
const hasText = (record: StoredRecord, key: string) => {
  const value = record[key]
  return typeof value === 'string' && value.trim().length > 0
}
const hasNumber = (record: StoredRecord, key: string) => typeof record[key] === 'number' && Number.isFinite(record[key])
const hasOptionalString = (record: StoredRecord, key: string) => !(key in record) || typeof record[key] === 'string'
const isDate = (value: unknown) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00')
  return Number.isFinite(+date) && `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` === value
}
const isTime = (value: unknown) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

function isCollectionRecord(key: CollectionKey, value: unknown): boolean {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id.trim()) return false
  switch (key) {
    case 'units':
      return hasText(value, 'name')
    case 'rooms':
      return hasText(value, 'name') && hasText(value, 'unitId') && hasText(value, 'status') &&
        hasString(value, 'description') && (value.capacity === null || (typeof value.capacity === 'number' && Number.isInteger(value.capacity) && value.capacity >= 1)) &&
        (!('archived' in value) || typeof value.archived === 'boolean') &&
        (!('areaM2' in value) || (typeof value.areaM2 === 'number' && Number.isFinite(value.areaM2) && value.areaM2 > 0)) &&
        (!('shiftPrices' in value) || (isRecord(value.shiftPrices) && hasNumber(value.shiftPrices, 'morning') && hasNumber(value.shiftPrices, 'afternoon') && hasNumber(value.shiftPrices, 'night')))
    case 'professionals':
      return hasText(value, 'name') && hasString(value, 'specialty') && hasText(value, 'unitId') &&
        hasText(value, 'roomId') && hasString(value, 'shift') && hasText(value, 'status') &&
        typeof value.value === 'number' && Number.isFinite(value.value) && value.value >= 0
    case 'schedules':
      return (value.date === undefined || isDate(value.date)) &&
        (value.week === undefined || (typeof value.week === 'number' && Number.isInteger(value.week))) &&
        (value.day === undefined || (typeof value.day === 'number' && Number.isInteger(value.day) && value.day >= 0 && value.day <= 6)) &&
        isTime(value.time) && hasText(value, 'status') && hasText(value, 'roomId') &&
        hasText(value, 'unitId') && (typeof value.professionalId === 'string' || value.professionalId === null) &&
        (typeof value.userId === 'string' || value.userId === null) && hasString(value, 'shift') &&
        typeof value.value === 'number' && Number.isFinite(value.value) && value.value >= 0 && hasString(value, 'note') &&
        hasOptionalString(value, 'endTime') && (value.endTime === undefined || isTime(value.endTime)) &&
        (!('fixed' in value) || typeof value.fixed === 'boolean')
    case 'financial':
      return (value.kind === undefined || value.kind === 'receivable' || value.kind === 'payable') &&
        (value.unitId === undefined || typeof value.unitId === 'string') &&
        hasOptionalString(value, 'rentalPeriod') && hasString(value, 'professionalId') &&
        hasText(value, 'description') && typeof value.value === 'number' && Number.isFinite(value.value) && value.value >= 0 &&
        isDate(value.dueDate) && hasText(value, 'status') &&
        (value.paymentDate === null || value.paymentDate === undefined || isDate(value.paymentDate))
    case 'conveniences':
      return hasText(value, 'productId') && hasText(value, 'professionalId') &&
        typeof value.quantity === 'number' && Number.isInteger(value.quantity) && value.quantity >= 1 &&
        typeof value.unitValue === 'number' && Number.isFinite(value.unitValue) && value.unitValue >= 0 && isDate(value.date) && hasText(value, 'status')
  }
}

export function isCollection<K extends CollectionKey>(key: K, value: unknown): value is Collections[K] {
  if (!Array.isArray(value) || !value.every(item => isCollectionRecord(key, item))) return false
  const ids = value.map(item => (item as StoredRecord).id)
  return new Set(ids).size === ids.length
}

export function isSettings(value: unknown): value is Settings {
  return isRecord(value) &&
    (value.theme === undefined || value.theme === 'light' || value.theme === 'dark') &&
    (value.whatsapp === undefined || typeof value.whatsapp === 'string')
}

export function assertSupportedStorageVersion() {
  const version = loadData<unknown>(SCHEMA_VERSION_KEY)
  if (version !== null && (typeof version !== 'number' || !Number.isInteger(version) || version < 0 || version > CURRENT_SCHEMA_VERSION)) {
    throw new Error('A versão dos dados salvos não é compatível com esta versão do Attento.')
  }
}

export function loadCollection<K extends CollectionKey>(key: K): Collections[K] | null {
  const value = loadData<unknown>(KEYS[key])
  if (value === null) return null
  if (!isCollection(key, value)) throw new Error(`Os dados de ${key} são inválidos. O conteúdo original foi preservado.`)
  return value
}

export function loadData<T>(key: string): T | null {
  const raw = localStorage.getItem(key)
  return raw === null ? null : JSON.parse(raw) as T
}

export function saveData(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) }
  catch { throw new Error('Não foi possível salvar. Verifique o espaço e a permissão de armazenamento do navegador e tente novamente.') }
}

export function upgradeStorageSchema(validateExistingData: () => void) {
  assertSupportedStorageVersion()
  const storedVersion = loadData<unknown>(SCHEMA_VERSION_KEY)
  let version = storedVersion === null ? 0 : storedVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0 || version > CURRENT_SCHEMA_VERSION) {
    throw new Error('A versão dos dados salvos não é compatível com esta versão do Attento.')
  }
  while (version < CURRENT_SCHEMA_VERSION) {
    if (version === 0) validateExistingData()
    version += 1
    saveData(SCHEMA_VERSION_KEY, version)
  }
}

export const uid = (prefix = 'id') => `${prefix}_${crypto.randomUUID()}`
