import { useState } from 'react'
import { Modal } from './Modal'
import { Field, FormActions, Options, Select } from './Fields'
import type { Collections, Convenience } from '../services/models'
import { CONVENIENCE_PRODUCTS, money } from '../services/models'
import { saveRecord } from '../services/repository'

export function ConvenienceEditor({ record, data, onClose, onSaved, fixedProfessional = false }: { record: Convenience; data: Collections; onClose(): void; onSaved(): void; fixedProfessional?: boolean }) {
  const [draft, setDraft] = useState(record), [error, setError] = useState('')
  const update = (values: Partial<Convenience>) => setDraft({ ...draft, ...values })
  return <Modal title={record.id ? 'Editar consumo' : 'Registrar consumo'} onClose={onClose}><form onSubmit={event => { event.preventDefault(); try { saveRecord('conveniences', draft); onSaved() } catch (failure) { setError((failure as Error).message) } }}><div className="modal-body">
    <Select label="Conveniência" value={draft.productId} onChange={productId => update({ productId, unitValue: CONVENIENCE_PRODUCTS.find(item => item.id === productId)!.price })}><Options items={CONVENIENCE_PRODUCTS} /></Select>
    {fixedProfessional ? <p>Profissional: <strong>{data.professionals.find(item => item.id === record.professionalId)?.name}</strong></p> : <Select label="Profissional" value={draft.professionalId} required onChange={professionalId => update({ professionalId })}><Options items={[...data.professionals].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }))} /></Select>}
    <Field label="Data do consumo" type="date" required value={draft.date} onChange={event => update({ date: event.target.value })} />
    <Field label="Quantidade" type="number" min="1" step="1" required value={draft.quantity} onChange={event => update({ quantity: Number(event.target.value) })} />
    <Field label="Valor unitário (R$)" type="number" min="0" step="0.01" required value={draft.unitValue} onChange={event => update({ unitValue: Number(event.target.value) })} />
    <p>Total calculado: <strong>{money(draft.quantity * draft.unitValue)}</strong></p>
    <Select label="Status" value={draft.status} onChange={status => update({ status })}><option value="pendente">Pendente</option><option value="pago">Pago</option></Select>{error && <p role="alert">{error}</p>}
  </div><FormActions onClose={onClose} /></form></Modal>
}
