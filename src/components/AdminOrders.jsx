import { useMemo, useState } from 'react'
import { FiTrash2, FiMapPin, FiPhone, FiCreditCard, FiUser, FiFileText } from 'react-icons/fi'
import { FaWhatsapp } from 'react-icons/fa'
import { Drawer, Toast, useConfirm } from './ui'
import { FilterChips, HeadRow, InfoList, MobileCard, RowButton, SectionLabel, StatusPicker, StatusPill, useMinuteTick } from './adminShared'
import { PED_ST, PED_NEXT, money, relativeDay, timeAgo, toDate, todayLocal, waLinkTo } from '../lib/data'
import { orderDateOf } from '../services/firestore'

const HINTS = { nuevo: 'Clic para avanzar', preparando: 'Clic para avanzar', entregado: 'Clic para reiniciar', cancelado: 'Clic para reactivar' }

const FILTERS = [
  ['todos', 'Todos'],
  ['hoy', 'Hoy'],
  ['ayer', 'Ayer'],
  ['proximos', 'Mañana y después'],
  ['anteriores', 'Anteriores']
]

function matches(filter, ymd) {
  const hoy = todayLocal()
  const ayer = todayLocal(-1)
  if (filter === 'hoy') return ymd === hoy
  if (filter === 'ayer') return ymd === ayer
  if (filter === 'proximos') return ymd > hoy
  if (filter === 'anteriores') return ymd < ayer
  return true
}

const statusOf = (p) => (PED_ST[p.status] ? p.status : 'nuevo')
const hourOf = (p) => toDate(p.createdAt)?.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) || ''
const itemsText = (p) => (p.items || []).map((i) => `${i.quantity || 1}× ${i.name}`).join(', ')

function waMessage(p) {
  const name = (p.customerName || '').split(' ')[0]
  const base = `Hola ${name}, te escribe Ruby Sazón sobre tu pedido ${p.code || ''}.`
  const extra = {
    nuevo: 'Ya lo recibimos.',
    preparando: 'Ya lo estamos preparando.',
    entregado: '¡Gracias por tu compra! Esperamos que lo disfrutes.',
    cancelado: 'Queríamos contarte que el pedido fue cancelado.'
  }[statusOf(p)]
  return `${base} ${extra}`
}

export default function AdminOrders({ pedidos, setEstado, remove, error }) {
  const [filter, setFilter] = useState('todos')
  const [selectedId, setSelectedId] = useState(null)
  const [confirm, confirmUI] = useConfirm()
  useMinuteTick()

  const rows = useMemo(() => pedidos.map((p) => ({ ...p, ymd: orderDateOf(p) })), [pedidos])
  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map(([k]) => [k, rows.filter((r) => matches(k, r.ymd)).length])),
    [rows]
  )
  const visible = rows.filter((r) => matches(filter, r.ymd))
  const selected = rows.find((r) => r.id === selectedId) || null

  const advance = (p) => setEstado(p.id, PED_NEXT[statusOf(p)])

  async function handleDelete(p) {
    if (!(await confirm(`¿Eliminar el pedido ${p.code || ''} de ${p.customerName}? Esta acción no se puede deshacer.`, { title: 'Eliminar pedido' }))) return
    if (await remove(p.id)) setSelectedId(null)
  }

  return <>
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-serif text-3xl text-ruby">Pedidos</h2>
        <p className="mt-1 text-xs text-muted">Haz clic en el estado para avanzarlo, o en la fila para ver el detalle.</p>
      </div>
    </div>

    {error && <div className="mb-4"><Toast kind="error">{error}</Toast></div>}

    <FilterChips
      label="Filtrar pedidos por fecha"
      value={filter}
      onChange={setFilter}
      options={FILTERS.filter(([k]) => k === 'todos' || k === 'hoy' || counts[k] > 0).map(([k, label]) => [k, label, counts[k]])}
    />

    {/* Celular: tarjetas con el estado siempre visible */}
    <ul className="space-y-3 md:hidden">
      {visible.map((p) => {
        const status = statusOf(p)
        const done = status === 'entregado' || status === 'cancelado'
        return (
          <MobileCard
            key={p.id}
            onOpen={() => setSelectedId(p.id)}
            label={`Ver pedido de ${p.customerName}`}
            muted={done}
            side={<>
              <StatusPill
                status={status}
                labels={PED_ST}
                hint={HINTS[status]}
                showArrow={status === 'nuevo' || status === 'preparando'}
                next={{ label: PED_ST[PED_NEXT[status]], onClick: () => advance(p) }}
              />
              <span className="text-[11px] text-muted">{HINTS[status]}</span>
            </>}
          >
            <span className="flex items-baseline justify-between gap-2">
              <span className="truncate font-semibold text-ink">{p.customerName}</span>
              <span className="shrink-0 font-semibold tabular-nums text-ink">{money(p.total)}</span>
            </span>
            <span className="mt-1 block truncate text-sm text-ink/80">{itemsText(p)}</span>
            <span className="mt-1 block text-[11px] text-muted">{relativeDay(p.ymd)} · {hourOf(p)} · {timeAgo(p.createdAt)}</span>
          </MobileCard>
        )
      })}
      {!visible.length && <li className="card p-6 text-center text-sm text-muted">{pedidos.length ? 'No hay pedidos para este filtro.' : 'Aún no hay pedidos.'}</li>}
    </ul>

    <div className="card hidden overflow-x-auto md:block">
      <table className="w-full text-sm">
        <HeadRow columns={[['Fecha'], ['Cliente'], ['Pedido'], ['Total', 'right'], ['Estado', 'center']]} />
        <tbody>
          {visible.map((p) => {
            const status = statusOf(p)
            const done = status === 'entregado' || status === 'cancelado'
            return (
              <RowButton key={p.id} onOpen={() => setSelectedId(p.id)} label={`Ver pedido de ${p.customerName}`} muted={done}>
                <td className="whitespace-nowrap px-4 py-4">
                  <span className={`block font-semibold ${p.ymd === todayLocal() && !done ? 'text-ruby' : ''}`}>{relativeDay(p.ymd)}</span>
                  <span className="block text-[11px] text-muted">{hourOf(p)}</span>
                </td>
                <td className="px-4 py-4">
                  <span className={`block font-semibold ${done ? '' : 'text-ink'}`}>{p.customerName}</span>
                  <span className="block font-mono text-[11px] text-muted">{[p.code, p.clientPhone].filter(Boolean).join(' · ')}</span>
                </td>
                <td className="max-w-[320px] px-4 py-4">
                  <span className={`block truncate ${done ? '' : 'text-ink'}`}>{itemsText(p)}</span>
                  <span className="block truncate text-[11px] text-muted">{[p.paymentMethod, p.address].filter(Boolean).join(' · ')}</span>
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-right">
                  <span className={`block font-semibold ${done ? '' : 'text-ink'}`}>{money(p.total)}</span>
                  <span className="block text-[11px] text-muted">{timeAgo(p.createdAt)}</span>
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-center">
                  <StatusPill
                    status={status}
                    labels={PED_ST}
                    hint={HINTS[status]}
                    showArrow={status === 'nuevo' || status === 'preparando'}
                    next={{ label: PED_ST[PED_NEXT[status]], onClick: () => advance(p) }}
                  />
                  <span className="mt-1 block text-[11px] text-muted">{HINTS[status]}</span>
                </td>
              </RowButton>
            )
          })}
          {!visible.length && (
            <tr><td colSpan={5} className="p-8 text-center text-muted">
              {pedidos.length ? 'No hay pedidos para este filtro.' : 'Aún no hay pedidos.'}
            </td></tr>
          )}
        </tbody>
      </table>
    </div>

    {selected && (
      <OrderDrawer
        order={selected}
        onClose={() => setSelectedId(null)}
        onStatus={(status) => setEstado(selected.id, status)}
        onDelete={() => handleDelete(selected)}
      />
    )}
    {confirmUI}
  </>
}

function OrderDrawer({ order: p, onClose, onStatus, onDelete }) {
  const status = statusOf(p)
  const items = p.items || []
  const info = [
    [FiUser, 'Cliente', p.customerName],
    [FiPhone, 'Teléfono', p.clientPhone],
    [FiMapPin, 'Dirección', p.address],
    [FiCreditCard, 'Medio de pago', p.paymentMethod]
  ]

  return (
    <Drawer
      title={`Pedido ${p.code || ''}`}
      subtitle={`${relativeDay(p.ymd)} · ${hourOf(p)} · ${timeAgo(p.createdAt)}`}
      onClose={onClose}
      center
      footer={
        <div className="flex flex-wrap gap-2">
          {p.clientPhone
            ? <a href={waLinkTo(p.clientPhone, waMessage(p))} target="_blank" rel="noreferrer" className="btn btn-primary flex-1"><FaWhatsapp /> <span className="sm:hidden">WhatsApp</span><span className="hidden sm:inline">Escribir por WhatsApp</span></a>
            : <p className="flex-1 self-center text-[11px] text-muted">El cliente no dejó teléfono.</p>}
          <button type="button" onClick={onDelete} className="btn btn-danger"><FiTrash2 /> Eliminar</button>
        </div>
      }
    >
      <section>
        <SectionLabel>Estado</SectionLabel>
        <div className="mt-3"><StatusPicker value={status} labels={PED_ST} onChange={onStatus} /></div>
      </section>

      <section className="mt-7">
        <SectionLabel>Cliente y entrega</SectionLabel>
        <InfoList rows={info} />
      </section>

      <section className="mt-7">
        <SectionLabel>Pedido</SectionLabel>
        <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
          {items.map((i, n) => (
            <li key={`${i.id}-${n}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <span><span className="font-semibold text-ruby">{i.quantity || 1}×</span> {i.name}</span>
              {Number(i.price) > 0 && <span className="whitespace-nowrap text-muted">{money(Number(i.price) * Number(i.quantity || 1))}</span>}
            </li>
          ))}
          <li className="flex items-center justify-between bg-cream px-4 py-3 text-sm font-semibold">
            <span>Total</span>
            <span className="text-ruby">{money(p.total)}</span>
          </li>
        </ul>
        {p.note && (
          <div className="mt-4 flex gap-3 rounded-lg bg-blush p-4 text-sm">
            <FiFileText className="mt-0.5 shrink-0 text-ruby" aria-hidden />
            <p><span className="block text-[11px] text-muted">Nota del cliente</span>{p.note}</p>
          </div>
        )}
      </section>
    </Drawer>
  )
}
