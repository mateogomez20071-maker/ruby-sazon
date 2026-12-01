import { useEffect, useMemo, useState } from 'react'
import { FiCheck, FiSearch } from 'react-icons/fi'
import { FaWhatsapp } from 'react-icons/fa'
import { filterOptions, getCategoryList, normalizeCategories } from '../utils/menu'
import { money, waLink } from '../lib/data'

const empty = () => ({ arroces: [], ensaladas: [], proteinas: [] })
const emptyQuery = () => ({ arroces: '', ensaladas: '', proteinas: '' })

export default function PublicMenuBuilder({ menu }) {
  const categories = useMemo(
    () => normalizeCategories(menu?.categories, menu?.items, menu?.categoryMeta),
    [menu]
  )
  const categoryList = useMemo(
    () => getCategoryList(menu?.categoryMeta, menu?.categories, menu?.items),
    [menu]
  )
  const [picks, setPicks] = useState(empty)
  const [queries, setQueries] = useState(emptyQuery)
  const [note, setNote] = useState('')
  const key = menu?.id || menu?.date || ''

  useEffect(() => {
    setPicks(empty()); setQueries(emptyQuery()); setNote('')
  }, [key])

  function toggle(categoryKey, option) {
    setPicks((prev) => {
      const current = Array.isArray(prev[categoryKey]) ? prev[categoryKey] : []
      const exists = current.some((o) => o.id === option.id)
      return {
        ...prev,
        [categoryKey]: exists
          ? current.filter((o) => o.id !== option.id)
          : [...current, option]
      }
    })
  }

  const groups = categoryList.map((c) => ({
    ...c,
    options: Array.isArray(picks[c.key]) ? picks[c.key] : []
  })).filter((g) => g.options.length)
  const total = groups.reduce((n, g) => n + g.options.length, 0)

  const message = [
    'Hola Ruby, quiero armar mi menú:',
    '',
    `Fecha: ${menu?.date || ''}`,
    '',
    ...groups.flatMap((g) => [
      `${g.emoji} ${g.label}:`,
      ...g.options.map((o) => `   • ${o.name}`),
      ''
    ]),
    ...(note.trim() ? [`Nota: ${note.trim()}`] : [])
  ].join('\n')

  return (
    <section className="mb-14" aria-label="Arma tu menú">
      <p className="eyebrow">Personaliza tu pedido</p>
      <h2 className="h2 mt-3">Arma tu menú</h2>
      <p className="mt-3 text-sm text-muted">Elige tus opciones de cada categoría y envíanos tu combinación por WhatsApp.</p>

      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {categoryList.map((c) => {
          const options = categories[c.key]
          const visible = filterOptions(options, queries[c.key])
          const selected = (picks[c.key] || []).map((o) => o.id)

          return (
            <article key={c.key} className="card p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-blush text-xl">{c.emoji}</span>
                <div>
                  <h3 className="font-serif text-xl text-ruby">{c.label}</h3>
                  <p className="text-[11px] text-muted">{options.length} opciones</p>
                </div>
              </div>

              <label className="mt-4 flex items-center gap-2 rounded-md border border-line bg-cream px-3">
                <FiSearch className="text-muted" />
                <input
                  type="search"
                  value={queries[c.key]}
                  onChange={(e) => setQueries((q) => ({ ...q, [c.key]: e.target.value }))}
                  placeholder={c.placeholder}
                  aria-label={`Buscar en ${c.label}`}
                  className="w-full bg-transparent py-2.5 text-sm outline-none"
                />
              </label>

              <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                {options.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted">Todavía no hay opciones en esta categoría.</p>
                ) : visible.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted">No encontramos opciones con ese nombre.</p>
                ) : visible.map((o) => {
                  const active = selected.includes(o.id)
                  const available = o.available !== false
                  return (
                    <button
                      type="button"
                      key={o.id}
                      disabled={!available}
                      onClick={() => toggle(c.key, o)}
                      aria-pressed={active}
                      className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm transition ${
                        active ? 'border-ruby bg-blush' : available ? 'border-line bg-white hover:border-ruby/40' : 'border-line bg-cream opacity-60'
                      }`}
                    >
                      <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${active ? 'border-ruby bg-ruby text-white' : 'border-ruby/40'}`}>
                        {active && <FiCheck size={11} />}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold text-ink">{o.name}</span>
                        {o.description && <span className="mt-0.5 block text-[11px] text-muted">{o.description}</span>}
                        {Number(o.price) > 0 && <span className="mt-1 block text-[11px] font-semibold text-ruby">{money(o.price)}</span>}
                        {!available && <span className="mt-1 block text-[10px] font-semibold text-red-700">No disponible</span>}
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="mt-3 text-[10px] text-muted">{visible.length} de {options.length} opciones</p>
            </article>
          )
        })}
      </div>

      <div className="card mt-6 p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-sage text-ruby"><FiCheck /></span>
          <div>
            <p className="eyebrow !text-[9px]">Tu selección</p>
            <h3 className="font-serif text-2xl text-ruby">Así queda tu menú</h3>
          </div>
        </div>

        {total === 0 ? (
          <p className="mt-4 text-sm text-muted">Todavía no elegiste ninguna opción.</p>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {groups.map((g) => (
              <div key={g.key} className="rounded-lg bg-cream p-4">
                <p className="eyebrow !text-[9px]">{g.emoji} {g.label}</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {g.options.map((o) => <li key={o.id}>• {o.name}{Number(o.price) > 0 ? ` — ${money(o.price)}` : ''}</li>)}
                </ul>
              </div>
            ))}
          </div>
        )}

        <label className="mt-5 block">
          <span className="mb-1.5 block text-xs font-semibold">Nota opcional</span>
          <textarea rows="2" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. Sin cebolla" />
        </label>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <a
            className={`btn btn-primary ${total === 0 ? 'pointer-events-none opacity-50' : ''}`}
            href={total === 0 ? undefined : waLink(message)}
            target="_blank"
            rel="noreferrer"
          >
            <FaWhatsapp /> Pedir por WhatsApp
          </a>
          {total === 0 && <span className="text-xs text-muted">Elige al menos una opción para pedir.</span>}
        </div>
      </div>
    </section>
  )
}
