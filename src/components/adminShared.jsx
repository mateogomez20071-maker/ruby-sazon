/*
 * Piezas compartidas por Pedidos, Reservas, Eventos e Inventario
 * para que todo el panel se vea y se use igual.
 */
import { useEffect, useState } from 'react'

export const TONES = {
  nuevo: { pill: 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100', dot: 'bg-amber-500' },
  pendiente: { pill: 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100', dot: 'bg-amber-500' },
  preparando: { pill: 'border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100', dot: 'bg-indigo-500' },
  entregado: { pill: 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100', dot: 'bg-emerald-500' },
  aceptada: { pill: 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100', dot: 'bg-emerald-500' },
  cancelado: { pill: 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100', dot: 'bg-rose-500' },
  cancelada: { pill: 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100', dot: 'bg-rose-500' }
}

/* Pastilla que avanza al siguiente estado con un clic. */
export function StatusPill({ status, labels, next, hint, showArrow = true }) {
  const tone = TONES[status] || TONES.pendiente
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); next.onClick() }}
      title={`${hint} → ${next.label}`}
      aria-label={`Estado: ${labels[status]}. ${hint}: ${next.label}`}
      className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${tone.pill}`}
    >
      <span className={`h-2 w-2 rounded-full ${tone.dot}`} />
      {labels[status]}
      {showArrow && <span aria-hidden className="opacity-60">→</span>}
    </button>
  )
}

/* Selector de estado dentro del panel de detalle. */
export function StatusPicker({ value, labels, onChange }) {
  const entries = Object.entries(labels)
  return (
    <div className={`grid gap-2 ${entries.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`} role="radiogroup" aria-label="Actualizar estado">
      {entries.map(([k, label]) => {
        const active = value === k
        const tone = TONES[k] || TONES.pendiente
        return (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => !active && onChange(k)}
            className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
              active ? tone.pill + ' shadow-sm' : 'border-line bg-white text-muted hover:border-ruby/40 hover:text-ruby'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${active ? tone.dot : 'bg-line'}`} />
            {label}
          </button>
        )
      })}
    </div>
  )
}

/* Botones de filtro con contador: [[clave, etiqueta, cantidad], ...] */
export function FilterChips({ options, value, onChange, label }) {
  return (
    <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label={label}>
      {options.map(([k, text, count]) => (
        <button
          key={k}
          type="button"
          role="tab"
          aria-selected={value === k}
          onClick={() => onChange(k)}
          className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
            value === k ? 'border-ruby bg-ruby text-white' : 'border-line bg-white text-muted hover:border-ruby/40 hover:text-ruby'
          }`}
        >
          {text}{count !== undefined && <span className={value === k ? ' text-white/75' : ' text-muted/70'}> {count}</span>}
        </button>
      ))}
    </div>
  )
}

/* Lista de datos con ícono en el panel de detalle: [[Icono, etiqueta, valor], ...] */
export function InfoList({ rows }) {
  return (
    <dl className="mt-3 space-y-3">
      {rows.filter(([, , v]) => v !== undefined && v !== null && v !== '').map(([Icon, label, value]) => (
        <div key={label} className="flex gap-3 text-sm">
          <Icon className="mt-0.5 shrink-0 text-ruby" aria-hidden />
          <div>
            <dt className="text-[11px] text-muted">{label}</dt>
            <dd className="whitespace-pre-line text-ink">{value}</dd>
          </div>
        </div>
      ))}
    </dl>
  )
}

export const SectionLabel = ({ children, className = '' }) => (
  <p className={`eyebrow !text-[9px] ${className}`}>{children}</p>
)

/* Fila de tabla clicable que abre el detalle (también con Enter). */
export function RowButton({ onOpen, label, muted, children }) {
  return (
    <tr
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen() }}
      aria-label={label}
      className={`cursor-pointer border-t border-line align-middle transition hover:bg-cream focus-visible:bg-cream focus-visible:outline-none ${muted ? 'text-muted' : ''}`}
    >
      {children}
    </tr>
  )
}

const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' }

export function HeadRow({ columns }) {
  return (
    <thead className="bg-sage">
      <tr>
        {columns.map(([h, align = 'left']) => (
          <th key={h} className={`px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-ruby ${ALIGN[align]}`}>{h}</th>
        ))}
      </tr>
    </thead>
  )
}

/* Vuelve a dibujar cada minuto (para textos tipo "hace 3 min"). */
export function useMinuteTick() {
  const [, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60000)
    return () => clearInterval(t)
  }, [])
}
