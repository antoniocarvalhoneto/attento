import { useState } from 'react'
import { Page } from '../components/Page'
import { ConvenienceEditor } from '../components/ConvenienceEditor'
import { newConsumption } from '../services/conveniences'
import { DataTable, Options, PageHead, Select, Status } from '../components/Fields'
import { DeleteDialog, RecordActions } from '../components/RecordActions'
import type { Collections, Convenience } from '../services/models'
import { CONVENIENCE_PRODUCTS, money, nameOf } from '../services/models'
import { displayDate } from '../services/dashboard'
import { deleteRecord, markPaid } from '../services/repository'

export function ConveniencesPage() { return <Page>{(data, refresh) => <ConveniencesList data={data} refresh={refresh} />}</Page> }
function ConveniencesList({ data, refresh }: { data: Collections; refresh(): void }) {
  const [filter, setFilter] = useState('all'), [editing, setEditing] = useState<Convenience | null>(null), [removing, setRemoving] = useState<string | null>(null), [error, setError] = useState('')
  function pay(id: string) { try { markPaid('conveniences', id); setError(''); refresh() } catch (failure) { setError((failure as Error).message) } }
  return <><PageHead title="Conveniências" description="Registre o consumo de café, alimentos e impressões por profissional."><button className="btn btn-primary" disabled={!data.professionals.length} onClick={() => setEditing(newConsumption(data.professionals[0]?.id || ''))}>Registrar consumo</button></PageHead>{!data.professionals.length && <p>Cadastre um profissional antes de registrar consumo.</p>}{error && <p role="alert">{error}</p>}
    <div className="filter-bar"><Select label="Conveniência" value={filter} onChange={setFilter}><option value="all">Todas</option><Options items={CONVENIENCE_PRODUCTS} /></Select><button className="btn btn-ghost btn-sm" onClick={() => setFilter('all')}>Limpar</button></div>
    <DataTable empty="Nenhum consumo encontrado. Use Registrar consumo para começar ou altere o filtro." headers={['Conveniência', 'Profissional', 'Data', 'Quantidade', 'Valor unitário', 'Total', 'Status', 'Ações']} rows={data.conveniences.filter(item => filter === 'all' || item.productId === filter).map(item => ({ id: item.id, cells: [nameOf(CONVENIENCE_PRODUCTS, item.productId), nameOf(data.professionals, item.professionalId), displayDate(item.date), item.quantity, money(item.unitValue), money(item.quantity * item.unitValue), <Status key="status" value={item.status} />, <RecordActions key="actions" onEdit={() => setEditing(item)} onDelete={() => setRemoving(item.id)} onPay={item.status !== 'pago' ? () => pay(item.id) : undefined} />] }))} />
    {editing && <ConvenienceEditor record={editing} data={data} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh() }} />}
    {removing && <DeleteDialog onClose={() => setRemoving(null)} onConfirm={() => { deleteRecord('conveniences', removing); setRemoving(null); refresh() }} />}
  </>
}
