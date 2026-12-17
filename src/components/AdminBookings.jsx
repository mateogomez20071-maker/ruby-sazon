import { useMemo, useState } from 'react'
import { FiCalendar, FiClock, FiMail, FiMapPin, FiPhone, FiTag, FiTrash2, FiUser, FiUsers, FiFileText } from 'react-icons/fi'
import { FaWhatsapp } from 'react-icons/fa'
import { Drawer, Toast, useConfirm } from './ui'
import { FilterChips, HeadRow, InfoList, MobileCard, RowButton, SectionLabel, StatusPicker, StatusPill, useMinuteTick } from './adminShared'
import { RES_ST, RES_NEXT, RES_HINTS, fmtDate, normBookingStatus, relativeDay, timeAgo, todayLocal, waLinkTo } from '../lib/data'

const FILTERS = [
  ['todas', 'Todas'],
  ['pendientes', 'Pendientes'],
  ['proximas', 'Próximas'],
  ['pasadas', 'Pasadas']
]

function matches(filter, r) {
  const hoy = todayLocal()
  if (filter === 'pendientes') return r.st === 'pendiente'
  if (filter === 'proximas') return r.date >= hoy && r.st !== 'cancelada'
  if (filter === 'pasadas') return r.date && r.date < hoy
  return true
}

const peopleText = (p) => {
  if (!p) return ''
  return /^\d+$/.test(String(p).trim()) ? `${p} personas` : String(p)
}

function waMessage(r) {
  const name = (r.clientName || '').split(' ')[0]
  const base = `Hola ${name}, te escribe Ruby Sazón sobre tu solicitud de ${r.service || 'evento'} para el ${fmtDate(r.date)}.`
  const extra = {
    pendiente: 'Queremos contarte los detalles de la cotización.',
    aceptada: '¡Tu reserva está confirmada!',
    cancelada: 'Queríamos contarte que la reserva quedó cancelada.'
  }[r.st]
  return `${base} ${extra}`
}

export default function AdminBookings({ reservas, events = [], setEstado, remove, error, goEvents }) {
  const [filter, setFilter] = useState('todas')
  const [selectedId, setSelectedId] = useState(null)
  const [confirm, confirmUI] = useConfirm()
  useMinuteTick()

  const rows = useMemo(() => reservas.map((r) => ({ ...r, st: normBookingStatus(r.status) })), [reservas])
  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map(([k]) => [k, rows.filter((r) => matches(k, r)).length])),
    [rows]
  )
  const visible = rows.filter((r) => matches(filter, r))
  const selected = rows.find((r) => r.id === selectedId) || null

  async function handleDelete(r) {
    if (!(await confirm(`¿Eliminar la reserva de ${r.clientName}? Esta acción no se puede deshacer.`, { title: 'Eliminar reserva' }))) return
    if (await remove(r.id)) setSelectedId(null)
  }

  return <>
    <div className="mb-5">
      <h2 className="font-serif text-3xl text-ruby">Reservas</h2>
      <p className="mt-1 text-xs text-muted">Pendiente (cotizando) → Aceptada (se realizará y pasa a Eventos) → Cancelada. Haz clic en el estado para cambiarlo, o en la fila para ver el detalle.</p>
    </div>

    {error && <div className="mb-4"><Toast kind="error">{error}</Toast></div>}

    <FilterChips
      label="Filtrar reservas"
      value={filter}
      onChange={setFilter}
      options={FILTERS.map(([k, label]) => [k, label, counts[k]])}
    />

    {/* Celular: tarjetas con el estado siempre visible */}
    <ul className="space-y-3 md:hidden">
      {visible.map((r) => {
        const done = r.st === 'cancelada' || (r.date && r.date < todayLocal())
        return (
          <MobileCard
            key={r.id}
            onOpen={() => setSelectedId(r.id)}
            label={`Ver reserva de ${r.clientName}`}
            muted={done}
            side={<>
              <StatusPill
                status={r.st}
                labels={RES_ST}
                hint={RES_HINTS[r.st]}
                showArrow={r.st !== 'cancelada'}
                next={{ label: RES_ST[RES_NEXT[r.st]], onClick: () => setEstado(r.id, RES_NEXT[r.st]) }}
              />
              <span className="text-[11px] text-muted">{RES_HINTS[r.st]}</span>
            </>}
          >
            <span className="block font-semibold leading-snug text-ink">{r.clientName}</span>
            <span className={`mt-1 block text-sm font-semibold ${r.date === todayLocal() && !done ? 'text-ruby' : 'text-ink/80'}`}>{[relativeDay(r.date) || 'Sin fecha', r.time].filter(Boolean).join(' · ')}</span>
            <span className="mt-1 block truncate text-[11px] text-muted">{[r.service || 'Evento', peopleText(r.people), r.place].filter(Boolean).join(' · ')}</span>
          </MobileCard>
        )
      })}
      {!visible.length && <li className="card p-6 text-center text-sm text-muted">{reservas.length ? 'No hay reservas para este filtro.' : 'Aún no hay reservas.'}</li>}
    </ul>

    <div className="card hidden overflow-x-auto md:block">
      <table className="w-full text-sm">
        <HeadRow columns={[['Fecha del evento'], ['Cliente'], ['Servicio'], ['Recibida', 'right'], ['Estado', 'center']]} />
        <tbody>
          {visible.map((r) => {
            const done = r.st === 'cancelada' || (r.date && r.date < todayLocal())
            return (
              <RowButton key={r.id} onOpen={() => setSelectedId(r.id)} label={`Ver reserva de ${r.clientName}`} muted={done}>
                <td className="whitespace-nowrap px-4 py-4">
                  <span className={`block font-semibold ${r.date === todayLocal() && !done ? 'text-ruby' : ''}`}>{relativeDay(r.date) || 'Sin fecha'}</span>
                  <span className="block text-[11px] text-muted">{r.time}</span>
                </td>
                <td className="px-4 py-4">
                  <span className={`block font-semibold ${done ? '' : 'text-ink'}`}>{r.clientName}</span>
                  <span className="block font-mono text-[11px] text-muted">{r.clientPhone}</span>
                </td>
                <td className="max-w-[300px] px-4 py-4">
                  <span className={`block truncate ${done ? '' : 'text-ink'}`}>{r.service || 'Evento'}</span>
                  <span className="block truncate text-[11px] text-muted">{[peopleText(r.people), r.place].filter(Boolean).join(' · ')}</span>
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-right text-[11px] text-muted">{timeAgo(r.createdAt)}</td>
                <td className="whitespace-nowrap px-4 py-4 text-center">
                  <StatusPill
                    status={r.st}
                    labels={RES_ST}
                    hint={RES_HINTS[r.st]}
                    showArrow={r.st !== 'cancelada'}
                    next={{ label: RES_ST[RES_NEXT[r.st]], onClick: () => setEstado(r.id, RES_NEXT[r.st]) }}
                  />
                  <span className="mt-1 block text-[11px] text-muted">{RES_HINTS[r.st]}</span>
                </td>
              </RowButton>
            )
          })}
          {!visible.length && (
            <tr><td colSpan={5} className="p-8 text-center text-muted">
              {reservas.length ? 'No hay reservas para este filtro.' : 'Aún no hay reservas.'}
            </td></tr>
          )}
        </tbody>
      </table>
    </div>

    {selected && (
      <Drawer
        title={selected.clientName}
        subtitle={`Reserva recibida ${timeAgo(selected.createdAt)}`}
        onClose={() => setSelectedId(null)}
        center
        footer={
          <div className="flex flex-wrap gap-2">
            {selected.clientPhone
              ? <a href={waLinkTo(selected.clientPhone, waMessage(selected))} target="_blank" rel="noreferrer" className="btn btn-primary flex-1"><FaWhatsapp /> <span className="sm:hidden">WhatsApp</span><span className="hidden sm:inline">Escribir por WhatsApp</span></a>
              : <p className="flex-1 self-center text-[11px] text-muted">El cliente no dejó teléfono.</p>}
            <button type="button" onClick={() => handleDelete(selected)} className="btn btn-danger"><FiTrash2 /> Eliminar</button>
          </div>
        }
      >
        <section>
          <SectionLabel>Estado</SectionLabel>
          <div className="mt-3"><StatusPicker value={selected.st} labels={RES_ST} onChange={(s) => setEstado(selected.id, s)} /></div>
          {selected.st === 'aceptada' && (() => {
            const linked = events.find((e) => e.bookingId === selected.id || e.id === selected.eventId)
            return (
              <p className="mt-3 rounded-md bg-sage px-3 py-2 text-[11px] text-green-900">
                {linked ? <>Está en Eventos como «{linked.title}». </> : 'Se está agregando a Eventos… '}
                {linked && goEvents && <button type="button" onClick={goEvents} className="font-semibold underline">Ver en Eventos</button>}
              </p>
            )
          })()}
        </section>

        <section className="mt-7">
          <SectionLabel>Evento</SectionLabel>
          <InfoList rows={[
            [FiTag, 'Servicio', selected.service],
            [FiCalendar, 'Fecha', selected.date ? fmtDate(selected.date) + (relativeDay(selected.date) !== fmtDate(selected.date) ? ` (${relativeDay(selected.date)})` : '') : ''],
            [FiClock, 'Hora', selected.time],
            [FiUsers, 'Personas', peopleText(selected.people)],
            [FiMapPin, 'Lugar', selected.place]
          ]} />
        </section>

        <section className="mt-7">
          <SectionLabel>Cliente</SectionLabel>
          <InfoList rows={[
            [FiUser, 'Nombre', selected.clientName],
            [FiPhone, 'WhatsApp', selected.clientPhone],
            [FiMail, 'Correo', selected.email]
          ]} />
        </section>

        {selected.note && (
          <div className="mt-7 flex gap-3 rounded-lg bg-blush p-4 text-sm">
            <FiFileText className="mt-0.5 shrink-0 text-ruby" aria-hidden />
            <p><span className="block text-[11px] text-muted">Lo que tiene en mente</span>{selected.note}</p>
          </div>
        )}
      </Drawer>
    )}
    {confirmUI}
  </>
}
