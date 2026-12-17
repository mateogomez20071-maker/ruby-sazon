/*
 * Piezas compartidas por Pedidos, Reservas, Eventos e Inventario
 * para que todo el panel se vea y se use igual.
 */
import { useEffect, useState } from 'react'

/* Tonos por estado, desde los tokens de index.css (clases escritas completas para Tailwind). */
export const TONES = {
  nuevo: { pill: 'border-st-new-line bg-st-new-bg text-st-new hover:brightness-[.97]', dot: 'bg-st-new-dot' },
  pendiente: { pill: 'border-st-new-line bg-st-new-bg text-st-new hover:brightness-[.97]', dot: 'bg-st-new-dot' },
  preparando: { pill: 'border-st-progress-line bg-st-progress-bg text-st-progress hover:brightness-[.97]', dot: 'bg-st-progress-dot' },
  entregado: { pill: 'border-st-done-line bg-st-done-bg text-st-done hover:brightness-[.97]', dot: 'bg-st-done-dot' },
  aceptada: { pill: 'border-st-done-line bg-st-done-bg text-st-done hover:brightness-[.97]', dot: 'bg-st-done-dot' },
  cancelado: { pill: 'border-st-cancel-line bg-st-cancel-bg text-st-cancel hover:brightness-[.97]', dot: 'bg-st-cancel-dot' },
  cancelada: { pill: 'border-st-cancel-line bg-st-cancel-bg text-st-cancel hover:brightness-[.97]', dot: 'bg-st-cancel-dot' }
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
  <p className={`eyebrow ${className}`}>{children}</p>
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

/*
 * Tarjeta para el celular (las tablas se desplazaban de lado y escondían
 * la columna de estado). El área principal abre el detalle; el lado
 * derecho (estado o monto) es independiente, así no hay botones anidados.
 */
export function MobileCard({ onOpen, label, muted, children, side }) {
  return (
    <li className={`card flex items-stretch overflow-hidden ${muted ? 'opacity-80' : ''}`}>
      <button type="button" onClick={onOpen} aria-label={label} className="min-w-0 flex-1 p-4 text-left transition active:bg-cream">
        {children}
      </button>
      {side && <div className="flex shrink-0 flex-col items-end justify-center gap-1 border-l border-line px-3 py-3">{side}</div>}
    </li>
  )
}

const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' }

export function HeadRow({ columns }) {
  return (
    <thead className="bg-sage">
      <tr>
        {columns.map(([h, align = 'left']) => (
          <th key={h} className={`px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-ruby ${ALIGN[align]}`}>{h}</th>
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
