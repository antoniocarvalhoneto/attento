import type { Convenience } from './models'
import { CONVENIENCE_PRODUCTS } from './models'
import { dateKey } from './dates'

export function newConsumption(professionalId: string): Convenience {
  return { id: '', productId: CONVENIENCE_PRODUCTS[0].id, professionalId, quantity: 1, unitValue: CONVENIENCE_PRODUCTS[0].price, date: dateKey(), status: 'pendente' }
}

