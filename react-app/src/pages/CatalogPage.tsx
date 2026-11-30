import { useState } from 'react'
import { Page } from '../components/Page'
import { ConvenienceEditor } from '../components/ConvenienceEditor'
import { newConsumption } from '../services/conveniences'
import { Modal } from '../components/Modal'
import { DataTable, Field, FormActions, Options, PageHead, Select, Status } from '../components/Fields'
import { DeleteDialog, RecordActions } from '../components/RecordActions'
import type { Collections, Convenience, Professional, Room } from '../services/models'
import { money, nameOf } from '../services/models'
import { deleteRecord, saveRecord } from '../services/repository'

type Kind = 'rooms' | 'professionals'
type Record = Room | Professional
export function CatalogPage({ kind }: { kind: Kind }) { return <Page>{(data, refresh) => <Catalog key={kind} kind={kind} data={data} refresh={refresh} />}</Page> }
function Catalog({ kind, data, refresh }: { kind: Kind; data: Collections; refresh(): void }) {
  const [editing, setEditing] = useState<Record | null>(null), [viewing, setViewing] = useState<Record | null>(null), [removing, setRemoving] = useState<string | null>(null)
  const [consumption, setConsumption] = useState<Convenience | null>(null)
  const [message, setMessage] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const rooms = kind === 'rooms'
  const label = rooms ? 'Nova sala' : 'Adicionar profissional'
  function create() { setEditing(rooms ? { id: '', name: '', unitId: data.units[0]?.id || '', capacity: 6, description: '', status: 'disponivel' } : { id: '', name: '', specialty: '', unitId: data.rooms[0]?.unitId || '', roomId: data.rooms[0]?.id || '', shift: 'Manhã', value: 0, status: 'ativo' }) }
  return <><PageHead title={rooms ? 'Salas' : 'Profissionais'} description={rooms ? 'Consulte a capacidade e a situação de cada sala.' : 'Vincule cada profissional à unidade, à sala e ao turno de atendimento.'}><button className="btn btn-primary" onClick={create} disabled={!data.units.length || (!rooms && !data.rooms.length)}>{label}</button></PageHead>
    {message && <p role="status">{message}</p>}
    {!rooms && !data.rooms.length && <p role="status">Cadastre uma sala antes de adicionar um profissional.</p>}
    {rooms && <label><input type="checkbox" checked={showArchived} onChange={event => setShowArchived(event.target.checked)} /> Mostrar salas anteriores</label>}
    <DataTable empty={rooms ? 'Nenhuma sala cadastrada. Use “Nova sala” para incluir a primeira.' : 'Nenhum profissional cadastrado.'} headers={rooms ? ['Sala', 'Unidade', 'Área / capacidade', 'Status', 'Ações'] : ['Nome', 'Especialidade', 'Unidade', 'Sala', 'Turno', 'Valor', 'Status', 'Ações']} rows={data[kind].filter(item => !('archived' in item && item.archived) || showArchived).map(item => ({ id: item.id, cells: [item.name, ...('capacity' in item ? [nameOf(data.units, item.unitId), item.areaM2 ? `${item.areaM2} m²` : item.capacity ?? 'Não informada'] : [item.specialty, nameOf(data.units, item.unitId), nameOf(data.rooms, item.roomId), item.shift, money(item.value)]), <Status key="status" value={item.status} />, <RecordActions key="actions" onConsumption={!rooms ? () => { setMessage(''); setConsumption(newConsumption(item.id)) } : undefined} consumptionLabel={`Registrar consumo para ${item.name}`} onView={() => setViewing(item)} onEdit={() => setEditing(item)} onDelete={() => setRemoving(item.id)} />] }))} />
    {consumption && <ConvenienceEditor fixedProfessional record={consumption} data={data} onClose={() => setConsumption(null)} onSaved={() => { setConsumption(null); setMessage('Consumo registrado. Consulte os lançamentos em Conveniências.'); refresh() }} />}
    {editing && <CatalogEditor kind={kind} record={editing} data={data} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh() }} />}
    {removing && <DeleteDialog onClose={() => setRemoving(null)} onConfirm={() => { deleteRecord(kind, removing); setRemoving(null); refresh() }} />}
    {viewing && <Modal title={viewing.name} onClose={() => setViewing(null)}><div className="modal-body"><div className="info-row"><span>Unidade</span><span>{nameOf(data.units, viewing.unitId)}</span></div>{'capacity' in viewing ? <><div className="info-row"><span>Capacidade</span><span>{viewing.capacity ? viewing.capacity + ' pessoas' : 'Não informada'}</span></div>{viewing.areaM2 && <p>Área: {viewing.areaM2} m²</p>}{viewing.shiftPrices && <p>Referência dos turnos fixos: manhã {money(viewing.shiftPrices.morning)} · tarde {money(viewing.shiftPrices.afternoon)} · noite {money(viewing.shiftPrices.night)}. Valores não são preços por hora.</p>}<p>{viewing.description || 'Sem descrição.'}</p></> : <><p>Especialidade: {viewing.specialty || '—'}</p><p>Sala: {nameOf(data.rooms, viewing.roomId)}</p><p>Turno: {viewing.shift}</p><p>Valor: {money(viewing.value)}</p></>}<Status value={viewing.status} /></div></Modal>}
  </>
}
function CatalogEditor({ kind, record, data, onClose, onSaved }: { kind: Kind; record: Record; data: Collections; onClose(): void; onSaved(): void }) {
  const [draft, setDraft] = useState(record), [error, setError] = useState('')
  const update = (values: Partial<Room & Professional>) => setDraft({ ...draft, ...values })
  return <Modal title={record.id ? kind === 'rooms' ? 'Editar sala' : 'Editar profissional' : kind === 'rooms' ? 'Nova sala' : 'Adicionar profissional'} onClose={onClose}><form onSubmit={event => { event.preventDefault(); try { if ('capacity' in draft) saveRecord('rooms', { ...draft, name: draft.name.trim() }); else saveRecord('professionals', { ...draft, name: draft.name.trim() }); onSaved() } catch (failure) { setError((failure as Error).message) } }}><div className="modal-body">
    <Field label={kind === 'rooms' ? 'Nome da sala' : 'Nome'} value={draft.name} required onChange={event => update({ name: event.target.value })} />
    <Select label="Unidade" value={draft.unitId} required onChange={unitId => update('roomId' in draft ? { unitId, roomId: data.rooms.find(room => room.unitId === unitId)?.id || '' } : { unitId })}><Options items={data.units} /></Select>
    {'capacity' in draft ? <><Field label="Descrição" value={draft.description} onChange={event => update({ description: event.target.value })} /><Field label="Capacidade" type="number" min="1" step="1" value={draft.capacity ?? ''} onChange={event => update({ capacity: event.target.value ? Number(event.target.value) : null })} /><Select label="Status" value={draft.status} onChange={status => update({ status })}><option value="disponivel">Disponível</option><option value="manutencao">Manutenção</option><option value="inativa">Inativa</option></Select></> : <>
      <Field label="Especialidade" value={draft.specialty} onChange={event => update({ specialty: event.target.value })} /><Select label="Sala" value={draft.roomId} required onChange={roomId => update({ roomId })}><option value="">Selecione</option><Options items={data.rooms.filter(room => room.unitId === draft.unitId)} /></Select><Select label="Turno" value={draft.shift} onChange={shift => update({ shift })}>{['Manhã', 'Tarde', 'Noite', 'Conforme grade fixa'].map(shift => <option key={shift}>{shift}</option>)}</Select><Field label="Valor (R$)" type="number" min="0" step="0.01" required value={draft.value} onChange={event => update({ value: Number(event.target.value) })} /><Select label="Status" value={draft.status} onChange={status => update({ status })}><option value="ativo">Ativo</option><option value="inativo">Inativo</option></Select>
    </>}{error && <p role="alert">{error}</p>}
  </div><FormActions onClose={onClose} /></form></Modal>
}
