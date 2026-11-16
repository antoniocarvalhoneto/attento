import { beforeEach, expect, test, vi } from 'vitest'
import { createAuth } from './auth'
import { backupRecordCount, createBackup, mergeBackup, parseBackup } from './backup'
import { readData } from './repository'
import { KEYS } from './storage'

beforeEach(() => {
  createAuth().signIn('admin@demo.com', '123456')
  readData()
})

test('exporta apenas dados do Attento e mescla por ID sem apagar registros locais', () => {
  const backup = createBackup()
  const sessionBefore = localStorage.getItem('app_session')
  const usersBefore = localStorage.getItem('app_users')
  localStorage.setItem(KEYS.units, JSON.stringify([
    { id: 'horizonte', name: 'Nome local' },
    { id: 'local-only', name: 'Somente local' },
  ]))
  backup.data.units = [
    { id: 'horizonte', name: 'Nome importado' },
    { id: 'imported-only', name: 'Somente backup' },
  ]
  localStorage.setItem(KEYS.settings, JSON.stringify({ theme: 'light', whatsapp: '5511999999999' }))
  backup.settings = { theme: 'dark' }

  const parsed = parseBackup(JSON.stringify(backup))
  expect(backupRecordCount(parsed)).toBeGreaterThan(0)
  expect('app_users' in parsed).toBe(false)
  mergeBackup(parsed)

  expect(JSON.parse(localStorage.getItem(KEYS.units)!)).toEqual([
    { id: 'horizonte', name: 'Nome importado' },
    { id: 'local-only', name: 'Somente local' },
    { id: 'imported-only', name: 'Somente backup' },
  ])
  expect(JSON.parse(localStorage.getItem(KEYS.settings)!)).toEqual({ theme: 'dark', whatsapp: '5511999999999' })
  expect(localStorage.getItem('app_session')).toBe(sessionBefore)
  expect(localStorage.getItem('app_users')).toBe(usersBefore)
})

test('recusa JSON inválido e backups com registros incompatíveis', () => {
  expect(() => parseBackup('{')).toThrow('JSON válido')
  const backup = createBackup()
  const malformed: unknown = { ...backup, data: { ...backup.data, units: [{ id: 'bad', name: 7 }] } }
  expect(() => parseBackup(JSON.stringify(malformed))).toThrow('backup Attento válido')
  expect(() => mergeBackup(malformed)).toThrow('validado')
})

test('restaura dados anteriores se a gravação falhar durante a mesclagem', () => {
  const backup = createBackup()
  backup.data.units = [{ id: 'imported', name: 'Importado' }]
  const keys = [KEYS.units, KEYS.rooms, KEYS.professionals, KEYS.schedules, KEYS.financial, KEYS.conveniences, KEYS.settings]
  const before = keys.map(key => localStorage.getItem(key))
  const originalSetItem = Storage.prototype.setItem
  let failed = false
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (!failed && key === KEYS.professionals) {
      failed = true
      throw new Error('quota')
    }
    return originalSetItem.call(this, key, value)
  })

  expect(() => mergeBackup(backup)).toThrow('Não foi possível salvar')
  expect(keys.map(key => localStorage.getItem(key))).toEqual(before)
})
