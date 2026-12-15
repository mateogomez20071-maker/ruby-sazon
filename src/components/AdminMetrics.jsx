import { useMemo, useState } from 'react'
import { FiChevronLeft, FiChevronRight, FiTrendingDown, FiTrendingUp } from 'react-icons/fi'
import { RES_ST, money, normBookingStatus, toDate, todayLocal } from '../lib/data'
import { orderDateOf } from '../services/firestore'
import { eventIncome } from './AdminEvents'

/* Colores de la gráfica (validados para daltonismo y contraste sobre blanco). */
const C_PEDIDOS = '#8f3548'
const C_EVENTOS = '#c08a2e'

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const pad = (n) => String(n).padStart(2, '0')
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`
/* Montos cortos para encima de las barras: $5,4 M · $723 mil · $9.000 */
const shortMoney = (v) => {
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1).replace('.0', '').replace('.', ',')} M`
  if (v >= 1e4) return `$${Math.round(v / 1000)} mil`
  return money(v).replace(/\s/g, '')
}

/* "2026-12" ± n meses */
function shiftMonth(key, n) {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}
const monthLabel = (key) => { const [y, m] = key.split('-').map(Number); return `${cap(MONTHS[m - 1])} ${y}` }
const monthShort = (key) => MONTHS[Number(key.split('-')[1]) - 1].slice(0, 3)

/*
 * Semanas del mes, de lunes a domingo, recortadas al mes:
 * [{ n: 1, from: '2026-12-01', to: '2026-12-06', label: '1–6 dic' }, …]
 */
function weeksOf(key) {
  const [y, m] = key.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  const weeks = []
  let start = 1
  for (let d = 1; d <= last; d++) {
    const dow = new Date(y, m - 1, d).getDay() // 0 = domingo
    if (dow === 0 || d === last) {
      weeks.push({
        n: weeks.length + 1,
        from: `${key}-${pad(start)}`,
        to: `${key}-${pad(d)}`,
        label: start === d ? `${d} ${monthShort(key)}` : `${start}–${d} ${monthShort(key)}`
      })
      start = d + 1
    }
  }
  return weeks
}

/* Todo lo que pasó en un rango de fechas [from, to]. */
function summarize(from, to, { pedidos, events, reservas }) {
  const inRange = (ymd) => ymd && ymd >= from && ymd <= to
  const orders = pedidos.filter((p) => inRange(orderDateOf(p)))
  const delivered = orders.filter((p) => p.status === 'entregado')
  const evs = events.filter((e) => inRange(e.date))
  const books = reservas.filter((r) => {
    const d = toDate(r.createdAt)
    return d && inRange(todayLocal(0, d))
  })
  const ingresosPedidos = delivered.reduce((s, p) => s + Number(p.total || 0), 0)
  const ingresosEventos = evs.reduce((s, e) => s + eventIncome(e), 0)
  return {
    orders,
    delivered,
    cancelled: orders.filter((p) => p.status === 'cancelado').length,
    events: evs,
    bookings: books,
    ingresosPedidos,
    ingresosEventos,
    total: ingresosPedidos + ingresosEventos
  }
}

function Delta({ now, before, prevLabel }) {
  if (!before && !now) return <span className="text-muted">Sin movimiento en {prevLabel}</span>
  if (!before) return <span className="text-muted">Sin ingresos en {prevLabel}</span>
  const pct = Math.round(((now - before) / before) * 100)
  const up = pct >= 0
  /* Aumentos muy grandes se leen mejor como "x veces". */
  const text = pct > 300 ? `${(now / before).toFixed(1).replace('.0', '').replace('.', ',')} veces` : `${up ? '+' : ''}${pct}%`
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${up ? 'text-emerald-700' : 'text-red-700'}`}>
      {up ? <FiTrendingUp aria-hidden /> : <FiTrendingDown aria-hidden />}
      {text} <span className="font-normal text-muted">vs {prevLabel}</span>
    </span>
  )
}

const Stat = ({ label, value, sub }) => (
  <div className="card p-5">
    <p className="text-xs text-muted">{label}</p>
    <p className="mt-2 font-serif text-3xl text-ruby md:text-4xl">{value}</p>
    <p className="mt-1 text-[11px] text-muted">{sub}</p>
  </div>
)

const Legend = () => (
  <div className="flex flex-wrap gap-4 text-[11px] text-muted">
    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: C_PEDIDOS }} /> Pedidos entregados</span>
    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: C_EVENTOS }} /> Eventos</span>
  </div>
)

/* Barras apiladas por semana: pedidos abajo, eventos arriba. */
function WeeksChart({ weeks, today }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(1, ...weeks.map((w) => w.s.total))
  const H = 180
  return (
    <div className="relative">
      <div className="flex items-end gap-2 border-b border-line pt-8 sm:gap-4" style={{ height: H + 32 }}>
        {weeks.map((w, i) => {
          const hP = (w.s.ingresosPedidos / max) * H
          const hE = (w.s.ingresosEventos / max) * H
          const isNow = today >= w.from && today <= w.to
          return (
            <div
              key={w.n}
              className="group relative flex h-full flex-1 cursor-default flex-col items-center justify-end"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onClick={() => setHover(hover === i ? null : i)}
              aria-label={`Semana ${w.n}, ${w.label}: ${money(w.s.total)}`}
            >
              {w.s.total > 0 && (
                <span className="mb-1 whitespace-nowrap text-[10px] font-semibold text-ink">{shortMoney(w.s.total)}</span>
              )}
              <div className={`flex w-full max-w-[56px] flex-col justify-end gap-[2px] transition ${hover !== null && hover !== i ? 'opacity-40' : ''}`}>
                {hE > 0 && <div className="w-full rounded-t-[4px]" style={{ height: Math.max(hE, 3), background: C_EVENTOS }} />}
                {hP > 0 && <div className={`w-full ${hE > 0 ? '' : 'rounded-t-[4px]'}`} style={{ height: Math.max(hP, 3), background: C_PEDIDOS }} />}
                {!w.s.total && <div className="h-[2px] w-full rounded bg-line" />}
              </div>

              {hover === i && (
                <div className="pointer-events-none absolute bottom-full z-10 mb-2 w-44 rounded-lg border border-line bg-white p-3 text-[11px] shadow-lg">
                  <p className="font-semibold text-ink">Semana {w.n} · {w.label}</p>
                  <p className="mt-1.5 flex justify-between"><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm" style={{ background: C_PEDIDOS }} />Pedidos</span><span className="text-ink">{money(w.s.ingresosPedidos)}</span></p>
                  <p className="mt-0.5 flex justify-between"><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm" style={{ background: C_EVENTOS }} />Eventos</span><span className="text-ink">{money(w.s.ingresosEventos)}</span></p>
                  <p className="mt-1.5 flex justify-between border-t border-line pt-1.5 font-semibold text-ink"><span>Total</span><span>{money(w.s.total)}</span></p>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-4">
        {weeks.map((w) => {
          const isNow = today >= w.from && today <= w.to
          return (
            <div key={w.n} className={`flex-1 rounded-md py-1 text-center ${isNow ? 'bg-blush' : ''}`}>
              <p className={`text-[11px] font-semibold ${isNow ? 'text-ruby' : 'text-ink'}`}>{isNow ? 'Esta sem.' : `Sem ${w.n}`}</p>
              <p className="text-[10px] text-muted">{w.label}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function AdminMetrics({ reservas, pedidos, events }) {
  const today = todayLocal()
  const currentMonth = today.slice(0, 7)
  const [month, setMonth] = useState(currentMonth)
  const data = { reservas, pedidos, events }

  const weeks = useMemo(
    () => weeksOf(month).map((w) => ({ ...w, s: summarize(w.from, w.to, data) })),
    [month, reservas, pedidos, events]
  )
  const monthFrom = `${month}-01`
  const monthTo = weeks[weeks.length - 1].to
  const s = useMemo(() => summarize(monthFrom, monthTo, data), [month, reservas, pedidos, events])
  const prevKey = shiftMonth(month, -1)
  const prev = useMemo(() => summarize(`${prevKey}-01`, weeksOf(prevKey).at(-1).to, data), [prevKey, reservas, pedidos, events])

  const isFuture = month > currentMonth
  const done = s.events.filter((e) => e.date <= today).length
  const accepted = s.bookings.filter((r) => normBookingStatus(r.status) === 'aceptada').length

  /* Platos más pedidos del mes (sin pedidos cancelados). */
  const topDishes = useMemo(() => {
    const count = {}
    for (const p of s.orders) {
      if (p.status === 'cancelado') continue
      for (const i of p.items || []) {
        const k = String(i.name || '').trim()
        if (k) count[k] = (count[k] || 0) + Number(i.quantity || 1)
      }
    }
    return Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 5)
  }, [s])
  const maxDish = Math.max(1, ...topDishes.map(([, n]) => n))
  const gaId = import.meta.env.VITE_GA_ID
  const prevLabel = MONTHS[Number(prevKey.split('-')[1]) - 1]

  return <>
    {/* Encabezado con selector de mes */}
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-serif text-3xl text-ruby">Métricas</h2>
        <p className="mt-1 text-xs text-muted">Movimiento del mes y de cada semana. Usa las flechas para ver otros meses.</p>
      </div>
      <div className="flex items-center gap-2">
        {month !== currentMonth && (
          <button type="button" onClick={() => setMonth(currentMonth)} className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-muted hover:text-ruby">Mes actual</button>
        )}
        <div className="inline-flex items-center rounded-full border border-line bg-white">
          <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mes anterior" className="rounded-l-full p-2.5 text-muted hover:text-ruby"><FiChevronLeft /></button>
          <span className="min-w-[9.5rem] text-center text-sm font-semibold text-ink" aria-live="polite">{monthLabel(month)}</span>
          <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Mes siguiente" className="rounded-r-full p-2.5 text-muted hover:text-ruby"><FiChevronRight /></button>
        </div>
      </div>
    </div>

    {isFuture && (
      <p className="mb-4 rounded-md bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
        Mes futuro: los ingresos corresponden a eventos ya programados.
      </p>
    )}

    {/* Resumen del mes */}
    <div className="grid gap-4 md:grid-cols-3">
      <div className="card p-5">
        <p className="text-xs text-muted">Ingresos del mes</p>
        <p className="mt-2 font-serif text-3xl text-ruby md:text-4xl">{money(s.total)}</p>
        <p className="mt-1 text-[11px]"><Delta now={s.total} before={prev.total} prevLabel={prevLabel} /></p>
      </div>
      <Stat label="Ingresos por eventos" value={money(s.ingresosEventos)} sub={s.events.length ? `${plural(s.events.length, 'evento', 'eventos')} · ${plural(done, 'realizado', 'realizados')}` : 'Sin eventos este mes'} />
      <Stat label="Ingresos por pedidos" value={money(s.ingresosPedidos)} sub={`${plural(s.delivered.length, 'entregado', 'entregados')} de ${s.orders.length}`} />
    </div>
    <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
      <Stat label="Pedidos" value={s.orders.length} sub={s.cancelled ? plural(s.cancelled, 'cancelado', 'cancelados') : 'Recibidos en el mes'} />
      <Stat label="Eventos" value={s.events.length} sub={!s.events.length ? 'Sin eventos este mes' : s.events.length - done ? `${s.events.length - done} por realizar` : 'Todos realizados'} />
      <Stat label="Reservas recibidas" value={s.bookings.length} sub={plural(accepted, 'aceptada', 'aceptadas')} />
      <Stat label="Tasa de aceptación" value={s.bookings.length ? Math.round((accepted / s.bookings.length) * 100) + '%' : '—'} sub="Reservas del mes" />
    </div>

    {/* Semanas */}
    <div className="card mt-6 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-serif text-xl text-ruby">Ingresos por semana</h3>
        <Legend />
      </div>
      <div className="mt-2"><WeeksChart weeks={weeks} today={today} /></div>

      {/* Tabla con el detalle (también sirve como vista accesible de la gráfica) */}
      {/* Celular: lista compacta por semana */}
      <ul className="mt-6 divide-y divide-line border-y border-line sm:hidden">
        {weeks.map((w) => {
          const isNow = today >= w.from && today <= w.to
          return (
            <li key={w.n} className={`flex items-center justify-between gap-3 px-1 py-2.5 text-xs ${isNow ? 'bg-blush/50' : ''}`}>
              <div>
                <p><span className="font-semibold text-ink">Sem {w.n}</span> <span className="text-muted">· {w.label}</span></p>
                <p className="mt-0.5 text-[11px] text-muted">{plural(w.s.orders.length, 'pedido', 'pedidos')} · {plural(w.s.events.length, 'evento', 'eventos')} · {plural(w.s.bookings.length, 'reserva', 'reservas')}</p>
              </div>
              <span className="whitespace-nowrap font-semibold text-ink">{money(w.s.total)}</span>
            </li>
          )
        })}
        <li className="flex items-center justify-between px-1 py-2.5 text-xs font-semibold"><span>Total del mes</span><span className="text-ruby">{money(s.total)}</span></li>
      </ul>

      <div className="mt-6 hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[520px] text-xs">
          <thead>
            <tr className="border-b border-line text-left text-[10px] uppercase tracking-wider text-ruby">
              <th className="py-2 pr-3 font-semibold">Semana</th>
              <th className="py-2 pr-3 text-right font-semibold">Pedidos</th>
              <th className="py-2 pr-3 text-right font-semibold">Eventos</th>
              <th className="py-2 pr-3 text-right font-semibold">Reservas</th>
              <th className="py-2 pr-3 text-right font-semibold">Ingresos pedidos</th>
              <th className="py-2 pr-3 text-right font-semibold">Ingresos eventos</th>
              <th className="py-2 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => {
              const isNow = today >= w.from && today <= w.to
              return (
                <tr key={w.n} className={`border-b border-line ${isNow ? 'bg-blush/50' : ''}`}>
                  <td className="whitespace-nowrap py-2.5 pr-3"><span className="font-semibold text-ink">Sem {w.n}</span> <span className="text-muted">· {w.label}</span></td>
                  <td className="py-2.5 pr-3 text-right">{w.s.orders.length}</td>
                  <td className="py-2.5 pr-3 text-right">{w.s.events.length}</td>
                  <td className="py-2.5 pr-3 text-right">{w.s.bookings.length}</td>
                  <td className="py-2.5 pr-3 text-right">{money(w.s.ingresosPedidos)}</td>
                  <td className="py-2.5 pr-3 text-right">{money(w.s.ingresosEventos)}</td>
                  <td className="py-2.5 text-right font-semibold text-ink">{money(w.s.total)}</td>
                </tr>
              )
            })}
            <tr className="font-semibold text-ink">
              <td className="py-2.5 pr-3">Total del mes</td>
              <td className="py-2.5 pr-3 text-right">{s.orders.length}</td>
              <td className="py-2.5 pr-3 text-right">{s.events.length}</td>
              <td className="py-2.5 pr-3 text-right">{s.bookings.length}</td>
              <td className="py-2.5 pr-3 text-right">{money(s.ingresosPedidos)}</td>
              <td className="py-2.5 pr-3 text-right">{money(s.ingresosEventos)}</td>
              <td className="py-2.5 text-right text-ruby">{money(s.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div className="mt-6 grid gap-6 md:grid-cols-2">
      <div className="card p-5">
        <h3 className="font-serif text-xl text-ruby">Platos más pedidos</h3>
        {topDishes.length ? (
          <div className="mt-4 space-y-3">
            {topDishes.map(([name, n]) => (
              <div key={name} className="text-xs">
                <div className="mb-1 flex justify-between gap-3"><span className="truncate">{name}</span><span className="font-semibold text-ink">{n}</span></div>
                <div className="h-2 rounded bg-blush"><div className="h-2 rounded-r" style={{ width: `${(n / maxDish) * 100}%`, background: C_PEDIDOS }} /></div>
              </div>
            ))}
          </div>
        ) : <p className="mt-3 text-xs text-muted">No hay pedidos en este mes.</p>}
      </div>

      <div className="card p-5">
        <h3 className="font-serif text-xl text-ruby">Reservas del mes por estado</h3>
        {s.bookings.length ? (
          <div className="mt-4 space-y-3">
            {Object.entries(RES_ST).map(([k, v]) => {
              const n = s.bookings.filter((r) => normBookingStatus(r.status) === k).length
              return (
                <div key={k} className="text-xs">
                  <div className="mb-1 flex justify-between"><span>{v}</span><span className="font-semibold text-ink">{n}</span></div>
                  <div className="h-2 rounded bg-blush"><div className="h-2 rounded-r" style={{ width: `${(n / s.bookings.length) * 100}%`, background: C_PEDIDOS }} /></div>
                </div>
              )
            })}
          </div>
        ) : <p className="mt-3 text-xs text-muted">No llegaron reservas en este mes.</p>}
      </div>
    </div>

    {gaId && (
      <div className="mt-6 rounded-lg bg-sage p-5 text-sm">
        <h3 className="font-serif text-xl text-ruby">Google Analytics</h3>
        <p className="mt-2 text-muted">Conectado con {gaId}. Consulta visitas, clics a WhatsApp y comportamiento en analytics.google.com.</p>
      </div>
    )}
  </>
}
