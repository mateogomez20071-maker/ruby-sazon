import { useEffect, useRef, useState } from 'react'
import { FiHome, FiCoffee, FiShoppingBag, FiCalendar, FiBarChart2, FiTrash2, FiLogOut, FiUpload, FiFlag, FiPackage } from 'react-icons/fi'
import { Arrow, Badge, Spinner, Toast, useConfirm } from '../../components/ui'
import { RES_ST, PED_ST, money, relativeDay, normBookingStatus as norm, todayLocal } from '../../lib/data'
import { logoutUser } from '../../services/auth'
import {
  watchBookings, updateBooking, deleteBooking,
  watchOrders, updateOrder, deleteOrder,
  getOwnerMenu, saveOwnerMenu, clearMenuPdf
} from '../../services/firestore'
import { cloudinaryStatus, uploadPdf } from '../../services/cloudinary'
import { DEFAULT_CATEGORY_META, normalizeCategories } from '../../utils/menu'
import AdminCategories from '../../components/AdminCategories'
import AdminImages from '../../components/AdminImages'
import AdminOrders from '../../components/AdminOrders'
import AdminMetrics from '../../components/AdminMetrics'
import AdminBookings from '../../components/AdminBookings'
import AdminEvents, { eventFromBooking } from '../../components/AdminEvents'
import AdminInventory from '../../components/AdminInventory'
import { EVENTS, INVENTORY, createOwned, deleteOwned, listOwned, saveErrorMessage } from '../../services/ownerData'

const tabs = [
  ['inicio', 'Inicio', FiHome],
  ['menu', 'Menú del día', FiCoffee],
  ['pedidos', 'Pedidos', FiShoppingBag],
  ['reservas', 'Reservas', FiCalendar],
  ['eventos', 'Eventos', FiFlag],
  ['inventario', 'Inventario', FiPackage],
  ['metricas', 'Métricas', FiBarChart2]
]

const Title = ({ children, sub, action }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h2 className="font-serif text-3xl text-ruby">{children}</h2>{sub && <p className="mt-1 text-xs text-muted">{sub}</p>}</div>{action}
  </div>
)
const Th = ({ children }) => <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-ruby">{children}</th>
const Stat = ({ label, value, sub }) => <div className="card p-5"><p className="text-xs text-muted">{label}</p><p className="mt-2 font-serif text-4xl text-ruby">{value}</p><p className="mt-1 text-[11px] text-muted">{sub}</p></div>
export default function Admin({ ownerId, onLogout, userName, ownerWarning }) {
  const [tab, setTab] = useState('inicio')
  const [reservas, setReservas] = useState([])
  const [events, setEvents] = useState([])
  const [inventory, setInventory] = useState([])
  const [bookingsError, setBookingsError] = useState('')
  const [eventsReady, setEventsReady] = useState(false)
  const creatingFor = useRef(new Set())
  const [pedidos, setPedidos] = useState([])
  const [menuMeta, setMenuMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState(null)
  const [ordersError, setOrdersError] = useState('')
  const [menuDirty, setMenuDirty] = useState(false)
  const [confirm, confirmUI] = useConfirm()

  function notify(text, kind = 'ok') {
    setNotice({ text, kind, at: Date.now() })
  }

  /* Los avisos se cierran solos. */
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), notice.kind === 'error' ? 7000 : 4000)
    return () => clearTimeout(t)
  }, [notice])

  async function load() {
    if (!ownerId) return
    setLoading(true)
    const [rm, re, ri] = await Promise.allSettled([
      getOwnerMenu(ownerId),
      listOwned(EVENTS, ownerId),
      listOwned(INVENTORY, ownerId)
    ])

    const failed = []
    if (rm.status === 'rejected') { console.error('Menú:', rm.reason); failed.push('menú') }
    if (re.status === 'rejected') { console.error('Eventos:', re.reason); failed.push('eventos') }
    if (ri.status === 'rejected') { console.error('Inventario:', ri.reason); failed.push('inventario') }

    setMenuMeta(rm.status === 'fulfilled' ? rm.value : null)
    setEvents(re.status === 'fulfilled' ? re.value : [])
    setEventsReady(re.status === 'fulfilled')
    setInventory(ri.status === 'fulfilled' ? ri.value : [])

    if (failed.length) {
      notify(`No se pudo cargar: ${failed.join(', ')}. Inténtalo de nuevo más tarde.`, 'error')
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [ownerId])

  /* Reservas en tiempo real. */
  useEffect(() => {
    if (!ownerId) return
    try {
      return watchBookings(ownerId, (list) => { setReservas(list); setBookingsError('') }, (e) => {
        console.error('Reservas:', e)
        setBookingsError('No se pudieron cargar las reservas. Inténtalo más tarde.')
      })
    } catch (e) {
      console.error(e)
    }
  }, [ownerId])

  /* Pedidos en tiempo real. */
  useEffect(() => {
    if (!ownerId) return
    try {
      return watchOrders(ownerId, (list) => { setPedidos(list); setOrdersError('') }, (e) => {
        console.error('Pedidos:', e)
        setOrdersError('No se pudieron cargar los pedidos. Inténtalo más tarde.')
      })
    } catch (e) {
      console.error(e)
    }
  }, [ownerId])

  /* Evita perder cambios del menú al salir del panel. */
  async function leave(action) {
    if (menuDirty && !(await confirm('Tienes cambios sin guardar en el menú. ¿Salir sin guardar?', { title: 'Cambios sin guardar', okLabel: 'Salir sin guardar' }))) return
    action()
  }

  function logout() {
    leave(async () => {
      await logoutUser()
      onLogout()
    })
  }

  /*
   * Crea el evento de una reserva aceptada (una sola vez por reserva).
   * La reserva guarda eventId para no volver a crearlo si luego se
   * elimina el evento a mano. force: se pidió aceptar de nuevo, así que
   * se crea otra vez si el evento anterior ya no existe.
   */
  async function ensureEventFor(booking, { force = false } = {}) {
    if (!eventsReady || creatingFor.current.has(booking.id)) return
    const linked = events.find((e) => e.bookingId === booking.id || e.id === booking.eventId)
    if (linked) return
    if (booking.eventId && !force) return
    creatingFor.current.add(booking.id)
    try {
      const created = await createOwned(EVENTS, ownerId, eventFromBooking(booking, userName))
      setEvents((l) => [...l, created])
      await updateBooking(ownerId, booking.id, { eventId: created.id })
      notify(`La reserva de ${booking.clientName} se agregó a Eventos.`)
    } catch (e) {
      console.error(e)
      creatingFor.current.delete(booking.id)
      notify(saveErrorMessage(e, 'crear el evento de la reserva'), 'error')
    }
  }

  /* Reservas aceptadas que todavía no tienen evento (por ejemplo, las de antes de este cambio). */
  useEffect(() => {
    if (loading || !eventsReady) return
    reservas
      .filter((r) => norm(r.status) === 'aceptada' && !r.eventId)
      .forEach((r) => ensureEventFor(r))
  }, [loading, eventsReady, reservas, events])

  async function changeBooking(id, status, { silent = false } = {}) {
    const before = reservas
    const booking = reservas.find((r) => r.id === id)
    const wasAccepted = norm(booking?.status) === 'aceptada'
    setReservas((l) => l.map((r) => r.id === id ? { ...r, status } : r))
    try {
      await updateBooking(ownerId, id, { status })
    } catch (e) {
      setReservas(before)
      notify(e.message, 'error')
      return
    }
    if (!silent) {
      const prev = norm(booking?.status)
      offerUndo(`Reserva de ${booking?.clientName || 'cliente'}: ${RES_ST[status]}`, () => changeBooking(id, prev, { silent: true }))
    }

    if (status === 'aceptada') {
      ensureEventFor({ ...booking, status }, { force: true })
      return
    }

    /* Deja de estar aceptada: se pregunta si también se quita el evento. */
    const linked = wasAccepted && events.find((e) => e.bookingId === id || e.id === booking?.eventId)
    if (linked && await confirm(
      `La reserva ya no está aceptada. ¿Eliminar también el evento "${linked.title}" de Eventos?`,
      { title: 'Evento de la reserva', okLabel: 'Eliminar evento' }
    )) {
      try {
        await deleteOwned(EVENTS, linked.id)
        setEvents((l) => l.filter((e) => e.id !== linked.id))
        notify('Evento eliminado.')
      } catch (e) {
        notify(saveErrorMessage(e, 'eliminar el evento'), 'error')
      }
    }
  }

  async function removeBooking(id) {
    try {
      await deleteBooking(ownerId, id)
      setReservas((l) => l.filter((r) => r.id !== id))
      notify('Reserva eliminada.')
      return true
    } catch (e) {
      notify(e.message, 'error')
      return false
    }
  }

  async function changeOrder(id, estado, { silent = false } = {}) {
    const before = pedidos
    const order = pedidos.find((p) => p.id === id)
    setPedidos((l) => l.map((p) => p.id === id ? { ...p, status: estado } : p))
    try {
      await updateOrder(ownerId, id, { status: estado })
      if (!silent) {
        const prev = order?.status || 'nuevo'
        offerUndo(`Pedido de ${order?.customerName || 'cliente'}: ${PED_ST[estado]}`, () => changeOrder(id, prev, { silent: true }))
      }
    } catch (e) {
      setPedidos(before)
      notify(e.message, 'error')
    }
  }

  /* «Deshacer» durante 5 segundos después de cambiar un estado con un toque. */
  const [undo, setUndo] = useState(null)
  function offerUndo(text, revert) { setUndo({ text, revert, at: Date.now() }) }
  useEffect(() => {
    if (!undo) return
    const t = setTimeout(() => setUndo(null), 5000)
    return () => clearTimeout(t)
  }, [undo])

  /* Pedidos nuevos: contador en la pestaña y en el título del navegador. */
  const nuevos = pedidos.filter((p) => (p.status || 'nuevo') === 'nuevo').length
  const pendientes = reservas.filter((r) => norm(r.status) === 'pendiente').length
  useEffect(() => {
    const base = 'Panel · Ruby Sazón'
    document.title = nuevos ? `(${nuevos}) ${nuevos === 1 ? 'Pedido nuevo' : 'Pedidos nuevos'} · Ruby Sazón` : base
    return () => { document.title = 'Ruby Sazón' }
  }, [nuevos])

  async function removeOrder(id) {
    try {
      await deleteOrder(ownerId, id)
      setPedidos((l) => l.filter((p) => p.id !== id))
      notify('Pedido eliminado.')
      return true
    } catch (e) {
      notify(e.message, 'error')
      return false
    }
  }

  return (
    <div className="min-h-screen">
      <header className="bg-ruby text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <div className="leading-none">
            <p className="font-serif text-2xl">Ruby Sazón</p>
            <p className="mt-1 text-[11px] uppercase tracking-[.2em]">Administración</p>
          </div>
          <div className="flex gap-2">
            <a href="#/" onClick={(e) => { if (menuDirty) { e.preventDefault(); leave(() => { location.hash = '/' }) } }} className="rounded border border-white/60 px-3 py-1.5 text-xs hover:bg-white/10"><span className="inline-flex items-center gap-1"><span className="hidden sm:inline">Ver sitio</span><span className="sm:hidden">Sitio</span> <Arrow /></span></a>
            <button onClick={logout} className="inline-flex items-center gap-1 rounded border border-white/60 px-3 py-1.5 text-xs hover:bg-white/10"><FiLogOut /> Salir</button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Secciones del panel">
          {tabs.map(([k, t, Icon]) => (
            <button
              key={k}
              onClick={(e) => { setTab(k); e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }) }}
              aria-current={tab === k ? 'page' : undefined} className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm ${tab === k ? 'border-white font-semibold' : 'border-transparent text-white/75 hover:text-white'}`}><Icon aria-hidden /> {t}
              {k === 'pedidos' && nuevos > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1.5 text-[11px] font-bold text-ruby" aria-label={`${nuevos} nuevos`}>{nuevos}</span>}
              {k === 'reservas' && pendientes > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white/25 px-1.5 text-[11px] font-bold text-white" aria-label={`${pendientes} pendientes`}>{pendientes}</span>}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10">
        {ownerWarning && <div className="mb-5"><Toast kind="error">{ownerWarning}</Toast></div>}
        {notice && <div className="mb-5"><Toast kind={notice.kind}>{notice.text}</Toast></div>}
        {loading ? <div className="card p-10 text-center text-muted">Cargando información…</div> : <>
          {tab === 'inicio' && <Inicio {...{ menuMeta, reservas, pedidos, events, setTab }} userName={userName} />}
          {/* El editor del menú se mantiene montado para no perder cambios al cambiar de pestaña. */}
          <div hidden={tab !== 'menu'}>
            <MenuCrud {...{ menuMeta, setMenuMeta, ownerId, confirm, onNotice: notify, onDirtyChange: setMenuDirty }} />
          </div>
          {tab === 'pedidos' && <AdminOrders pedidos={pedidos} setEstado={changeOrder} remove={removeOrder} error={ordersError} />}
          {tab === 'reservas' && <AdminBookings reservas={reservas} events={events} setEstado={changeBooking} remove={removeBooking} error={bookingsError} goEvents={() => setTab('eventos')} />}
          {tab === 'eventos' && (
            <AdminEvents
              {...{ events, setEvents, inventory, ownerId, userName, notify }}
              goInventory={() => setTab('inventario')}
            />
          )}
          {tab === 'inventario' && <AdminInventory items={inventory} setItems={setInventory} {...{ events, ownerId, notify, confirm }} />}
          {tab === 'metricas' && <AdminMetrics {...{ reservas, pedidos, events }} />}
        </>}
      </main>
      {confirmUI}
      {undo && (
        <div className="fixed inset-x-0 top-3 z-40 flex justify-center px-3" role="status">
          <div className="flex w-full max-w-md items-center justify-between gap-3 rounded-lg bg-ink px-4 py-3 text-sm text-white shadow-lg">
            <span className="min-w-0 truncate">{undo.text}</span>
            <button type="button" onClick={() => { const u = undo; setUndo(null); u.revert() }} className="shrink-0 rounded-md px-3 py-1.5 font-semibold text-blush underline underline-offset-4 hover:bg-white/10">Deshacer</button>
          </div>
        </div>
      )}
    </div>
  )
}

function Inicio({ menuMeta, reservas, pedidos, events, setTab, userName }) {
  const hoy = todayLocal()
  const opciones = Object.values(normalizeCategories(menuMeta?.categories, menuMeta?.items, menuMeta?.categoryMeta)).flat()
  const activos = opciones.filter((o) => o.available !== false)
  return <>
    <p className="text-sm font-semibold capitalize text-muted">{new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <h1 className="h1 mt-2">Buen día{userName ? `, ${userName.split(' ')[0]}` : ''}.</h1>
    <p className="mt-4 text-sm text-muted">Esto es lo que se está cocinando en tu emprendimiento.</p>
    <div className="mt-8 grid gap-4 md:grid-cols-4">
      <Stat label="Solicitudes pendientes" value={reservas.filter((r) => norm(r.status) === 'pendiente').length} sub="Por revisar y cotizar" />
      <Stat label="Opciones en el menú" value={activos.length} sub="Disponibles en la vista de hoy" />
      <Stat label="Próximos eventos" value={events.filter((e) => e.date >= hoy).length} sub="Programados en Eventos" />
      <Stat label="Pedidos por atender" value={pedidos.filter((p) => p.status === 'nuevo' || p.status === 'preparando').length} sub="Nuevos y en preparación" />
    </div>

    <div className="mt-12"><Title sub="Últimas solicitudes recibidas." action={<button onClick={() => setTab('reservas')} className="btn btn-outline !py-2 !text-xs">Ver todas <Arrow /></button>}>Reservas recientes</Title>
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="bg-sage"><tr><Th>Cliente</Th><Th>Servicio</Th><Th>Fecha y cantidad</Th><Th>Estado</Th></tr></thead>
        <tbody>{reservas.slice(0, 3).map((r) => <tr key={r.id} className="border-t border-line"><td className="px-4 py-3 font-semibold">{r.clientName}</td><td className="px-4 py-3 text-muted">{r.service}</td><td className="px-4 py-3 text-muted">{relativeDay(r.date)} · {r.people || r.clientPhone || ''}</td><td className="px-4 py-3"><Badge tone={norm(r.status)}>{RES_ST[norm(r.status)] || 'Pendiente'}</Badge></td></tr>)}</tbody></table></div>
    </div>

    <div className="mt-12"><Title sub="Se actualizan solos cuando llega un pedido." action={<button onClick={() => setTab('pedidos')} className="btn btn-outline !py-2 !text-xs">Ver pedidos <Arrow /></button>}>Últimos pedidos</Title>
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="bg-sage"><tr><Th>Cliente</Th><Th>Pedido</Th><Th>Total</Th><Th>Estado</Th></tr></thead>
        <tbody>{pedidos.slice(0, 3).map((p) => <tr key={p.id} className="border-t border-line"><td className="px-4 py-3 font-semibold">{p.customerName}</td><td className="px-4 py-3 text-muted">{p.items?.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</td><td className="px-4 py-3">{money(p.total)}</td><td className="px-4 py-3"><Badge tone={p.status}>{PED_ST[p.status] || 'Nuevo'}</Badge></td></tr>)}</tbody></table></div>
    </div>
  </>
}

function MenuCrud({ menuMeta, setMenuMeta, ownerId, confirm, onNotice, onDirtyChange }) {
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [cats, setCats] = useState(() => normalizeCategories(menuMeta?.categories, menuMeta?.items, menuMeta?.categoryMeta))
  const [categoryMeta, setCategoryMeta] = useState(() => menuMeta?.categoryMeta || DEFAULT_CATEGORY_META)
  const [kitchenOpen, setKitchenOpen] = useState(() => menuMeta?.kitchenOpen !== false)
  const cloud = cloudinaryStatus()

  useEffect(() => {
    setCats(normalizeCategories(menuMeta?.categories, menuMeta?.items, menuMeta?.categoryMeta))
    setCategoryMeta(menuMeta?.categoryMeta || DEFAULT_CATEGORY_META)
    setKitchenOpen(menuMeta?.kitchenOpen !== false)
  }, [menuMeta?.id])

  useEffect(() => { onDirtyChange?.(dirty) }, [dirty])

  /* Aviso del navegador si se cierra o recarga la página con cambios pendientes. */
  useEffect(() => {
    if (!dirty) return
    const h = (e) => { e.preventDefault(); e.returnValue = '' }
    addEventListener('beforeunload', h)
    return () => removeEventListener('beforeunload', h)
  }, [dirty])

  async function saveAll() {
    setSaving(true)
    try {
      const saved = await saveOwnerMenu(ownerId, {
        id: menuMeta?.id,
        title: menuMeta?.title || 'Menú del día',
        subtitle: menuMeta?.subtitle || '',
        availableUntil: menuMeta?.availableUntil || '15:00',
        pdfUrl: menuMeta?.pdfUrl || '', pdfName: menuMeta?.pdfName || '',
        pdfSource: menuMeta?.pdfSource || '', pdfPublicId: menuMeta?.pdfPublicId || '',
        images: menuMeta?.images || [], categories: cats, categoryMeta,
        kitchenOpen,
        items: menuMeta?.items || []
      })
      setMenuMeta(saved)
      setCats(normalizeCategories(saved.categories, saved.items, saved.categoryMeta))
      setKitchenOpen(saved.kitchenOpen !== false)
      setDirty(false)
      onNotice('Menú guardado correctamente.')
    } catch (e) {
      console.error(e)
      onNotice('No se pudo guardar el menú. Inténtalo de nuevo.', 'error')
    } finally {
      setSaving(false)
    }
  }

  /* Se sube apenas se elige el archivo (antes eran dos pasos: elegir y subir). */
  async function upload(file) {
    if (!file) return
    setUploading(true)
    try {
      const r = await uploadPdf(file, { publicId: menuMeta?.pdfPublicId || undefined })
      setMenuMeta((m) => ({ ...(m || {}), pdfUrl: r.url, pdfName: r.name, pdfSource: 'cloudinary', pdfPublicId: r.publicId }))
      setDirty(true)
      onNotice('Carta subida. Presiona «Guardar menú» para publicarla.')
    } catch (e) {
      onNotice(e?.message || 'No se pudo subir la carta.', 'error')
    } finally {
      setUploading(false)
    }
  }

  async function removePdf() {
    if (!(await confirm('¿Quitar la carta del menú? Los clientes dejarán de verla.', { title: 'Quitar carta', okLabel: 'Quitar' }))) return
    try {
      if (menuMeta?.id) await clearMenuPdf(ownerId, menuMeta.id)
      setMenuMeta((m) => ({ ...(m || {}), pdfUrl: '', pdfName: '', pdfSource: '', pdfPublicId: '' }))
      onNotice('Carta quitada del menú.')
    } catch (e) { onNotice(e.message, 'error') }
  }

  return <>
    <Title sub="Activa o desactiva los platos que se muestran hoy en el sitio."
      action={dirty ? <button onClick={saveAll} disabled={saving} className="btn btn-primary !py-2 !text-xs">{saving ? <Spinner /> : null} Guardar menú</button> : <span className="text-[11px] text-muted">Cambios guardados</span>}>
      Menú del día
    </Title>

    {dirty && <div className="mb-4"><Toast>Tienes cambios sin guardar. Presiona «Guardar menú» para publicarlos.</Toast></div>}

    {!cloud.configured && (
      <div className="mb-4">
        <Toast kind="error">
          Todavía no se pueden subir la carta ni imágenes: falta terminar la configuración de la página. Avísale a quien administra el sitio.
        </Toast>
      </div>
    )}

    <div className="card mb-6 flex flex-wrap items-end gap-3 p-5">
      <div className="flex-1 min-w-[220px]">
        <h2 className="font-serif text-xl text-ruby">Carta del día <span className="font-sans text-xs font-normal text-muted">(opcional)</span></h2>
        {menuMeta?.pdfUrl
          ? <p className="mt-2 text-xs"><a className="font-semibold text-ruby underline" href={menuMeta.pdfUrl} target="_blank" rel="noreferrer">Ver carta actual</a></p>
          : <p className="mt-2 text-[11px] text-muted">Sube el flyer o la carta del día.</p>}
      </div>
      <label className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-md bg-ruby px-4 py-2 text-xs font-semibold text-white transition hover:bg-ruby-dark focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ruby ${uploading || !cloud.configured ? 'pointer-events-none opacity-60' : ''}`}>
        {uploading ? <Spinner /> : <FiUpload aria-hidden />}
        {uploading ? 'Subiendo carta…' : menuMeta?.pdfUrl ? 'Reemplazar carta' : 'Subir carta'}
        <input
          type="file"
          accept=".pdf,application/pdf"
          disabled={uploading || !cloud.configured}
          onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }}
          className="sr-only"
        />
      </label>
      {menuMeta?.pdfUrl && <button type="button" onClick={removePdf} className="btn btn-danger !py-2 !text-xs"><FiTrash2 /> Quitar</button>}
    </div>

    <div className="card mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
      <div>
        <h2 className="font-serif text-2xl text-ruby">
          {kitchenOpen ? 'La cocina está abierta' : 'La cocina está cerrada'}
        </h2>
        <p className="mt-1 text-[11px] text-muted">
          {kitchenOpen
            ? 'El menú acepta pedidos normalmente.'
            : 'Los clientes verán: «¡Lo sentimos! Hoy nuestra cocina está cerrada, abrimos mañana nuevamente».'}
        </p>
      </div>
      <div role="radiogroup" aria-label="Estado de la cocina" className="inline-flex rounded-full border border-line bg-cream p-1">
        {[[true, 'Abierto'], [false, 'Cerrado']].map(([value, label]) => {
          const selected = kitchenOpen === value
          return (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => { if (!selected) { setKitchenOpen(value); setDirty(true) } }}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold transition ${
                selected
                  ? value ? 'bg-ruby text-white shadow-sm' : 'bg-ink text-white shadow-sm'
                  : 'text-muted hover:text-ruby'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${selected ? 'bg-white' : value ? 'bg-emerald-500' : 'bg-rose-500'}`} />
              {label}
            </button>
          )
        })}
      </div>
    </div>

    <AdminCategories
      categories={cats}
      categoryMeta={categoryMeta}
      onChange={setCats}
      onMetaChange={setCategoryMeta}
      onDirty={() => setDirty(true)}
      onNotice={onNotice}
    />

    <AdminImages
      ownerId={ownerId}
      menuMeta={menuMeta}
      setMenuMeta={setMenuMeta}
      onDirty={() => setDirty(true)}
      onNotice={onNotice}
    />
  </>
}

