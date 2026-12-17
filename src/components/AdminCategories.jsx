import { useState } from 'react'
import { FiEdit2, FiPause, FiPlay, FiPlus, FiTrash2 } from 'react-icons/fi'
import { Modal, useConfirm } from './ui'
import { DEFAULT_CATEGORY_META, getCategoryList, makeId, normalizeCategories, slugify } from '../utils/menu'
import { formatThousands, money, onlyDigits } from '../lib/data'

const blankOption = () => ({ name: '', description: '', price: '', available: true })
import CategoryIcon, { CATEGORY_ICONS } from './CategoryIcon'

export default function AdminCategories({ categories, categoryMeta, onChange, onMetaChange, onDirty, onNotice }) {
  const [active, setActive] = useState(null)
  const [editing, setEditing] = useState(null)
  const [newCategory, setNewCategory] = useState(null)
  const [confirm, confirmUI] = useConfirm()

  const cats = normalizeCategories(categories, undefined, categoryMeta)
  const list = getCategoryList(categoryMeta, cats)
  const currentKey = active && cats[active] !== undefined ? active : list[0]?.key
  const meta = list.find((c) => c.key === currentKey)
  const options = cats[currentKey] || []

  function commit(next) {
    onChange(next)
    onDirty()
  }

  function saveOption() {
    if (!editing.name.trim()) return onNotice('Escribe el nombre de la opción.', 'error')
    const option = {
      id: editing.id || makeId(),
      name: editing.name.trim(),
      description: editing.description || '',
      price: editing.price === '' ? 0 : Number(editing.price),
      available: editing.available !== false
    }
    const next = { ...cats, [currentKey]: [...options] }
    if (editing.index !== undefined) next[currentKey][editing.index] = option
    else next[currentKey].push(option)
    commit(next)
    setEditing(null)
  }

  async function removeOption(index) {
    if (!(await confirm('¿Eliminar esta opción del menú?', { title: 'Eliminar opción' }))) return
    commit({ ...cats, [currentKey]: options.filter((_, i) => i !== index) })
  }

  function toggleOption(index) {
    commit({
      ...cats,
      [currentKey]: options.map((o, i) => i === index ? { ...o, available: o.available === false } : o)
    })
  }

  async function removeCategory(key) {
    const category = list.find((c) => c.key === key)
    if (!(await confirm(`¿Eliminar la categoría "${category?.label || key}" y todas sus opciones?`, { title: 'Eliminar categoría' }))) return

    const nextMeta = (Array.isArray(categoryMeta) ? categoryMeta : [])
      .map((c) => c?.key === key ? { ...c, deleted: true } : c)

    if (!nextMeta.some((c) => c?.key === key)) {
      const base = DEFAULT_CATEGORY_META.find((c) => c.key === key)
      nextMeta.push({ ...(base || { key, label: key, singular: key, emoji: '🍽️' }), deleted: true })
    }

    onMetaChange(nextMeta)
    const nextCats = { ...cats }
    delete nextCats[key]
    commit(nextCats)
    if (currentKey === key) setActive(null)
    onNotice('Categoría eliminada. Guarda el menú para publicar el cambio.')
  }

  function addCategory() {
    const label = newCategory.label.trim()
    if (!label) return onNotice('Escribe el nombre de la categoría.', 'error')
    const key = slugify(label)
    if (cats[key] !== undefined) return onNotice('Esa categoría ya existe.', 'error')
    onMetaChange([...(Array.isArray(categoryMeta) ? categoryMeta : []), { key, label, ...(newCategory.icon ? { icon: newCategory.icon } : {}), singular: label.replace(/s$/, '') }])
    commit({ ...cats, [key]: [] })
    setActive(key)
    setNewCategory(null)
    onNotice('Categoría agregada. Guarda el menú para publicarla.')
  }

  return (
    <section className="card mt-6 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-ruby">Opciones del menú</h2>
          <p className="mt-1 text-[11px] text-muted">El cliente podrá elegir varias opciones por categoría.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline !py-2 !text-xs" onClick={() => setNewCategory({ label: '', icon: '' })}><FiPlus /> Agregar categoría</button>
          <button type="button" className="btn btn-outline !py-2 !text-xs" onClick={() => setEditing(blankOption())} disabled={!currentKey}><FiPlus /> Agregar opción</button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {list.map((c) => (
          <div
            key={c.key}
            className={`flex items-center gap-1 rounded-md pr-1 ${currentKey === c.key ? 'bg-ruby text-white' : 'bg-blush text-ruby'}`}
          >
            <button
              type="button"
              onClick={() => setActive(c.key)}
              className="inline-flex min-h-10 items-center gap-1.5 px-3 py-2 text-xs font-semibold"
            >
              <CategoryIcon meta={c} size={15} /> {c.label} <span className="ml-1 opacity-70">{(cats[c.key] || []).length}</span>
            </button>
            <button
              type="button"
              aria-label={`Eliminar categoría ${c.label}`}
              title={`Eliminar ${c.label}`}
              onClick={() => removeCategory(c.key)}
              className={`rounded p-1.5 ${currentKey === c.key ? 'hover:bg-white/20' : 'hover:bg-white/60'}`}
            >
              <FiTrash2 size={13} />
            </button>
          </div>
        ))}
      </div>

      {options.length === 0 ? (
        <p className="mt-5 rounded-md bg-cream p-5 text-center text-xs text-muted">Todavía no hay opciones en {meta?.label.toLowerCase()}.</p>
      ) : (
        <div className="mt-4 space-y-2">
          {options.map((o, i) => (
            <div key={o.id || i} className="flex flex-wrap items-center gap-3 rounded-lg border border-line p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{o.name}</p>
                {o.description && <p className="text-[11px] text-muted">{o.description}</p>}
                {Number(o.price) > 0 && <p className="text-[11px] font-semibold text-ruby">{money(o.price)}</p>}
              </div>
              <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${o.available === false ? 'bg-rose-100 text-red-700' : 'bg-sage text-green-900'}`}>
                {o.available === false ? 'No disponible' : 'Disponible'}
              </span>
              <div className="flex gap-1">
                <button type="button" aria-label="Activar o desactivar" onClick={() => toggleOption(i)} className="rounded p-2 hover:bg-blush">{o.available === false ? <FiPlay /> : <FiPause />}</button>
                <button type="button" aria-label="Editar" onClick={() => setEditing({ ...o, index: i })} className="rounded p-2 hover:bg-blush"><FiEdit2 /></button>
                <button type="button" aria-label="Eliminar" onClick={() => removeOption(i)} className="rounded p-2 text-red-700 hover:bg-rose-50"><FiTrash2 /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <Modal title={editing.index !== undefined ? 'Editar opción' : 'Agregar opción'} onClose={() => setEditing(null)}>
          <div className="space-y-4">
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-ruby"><CategoryIcon meta={meta} size={16} /> {meta?.label}</p>
            <label className="block text-xs font-semibold">Nombre<input className="input mt-1 font-normal" maxLength={80} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value.slice(0, 80) })} placeholder="Ej. Arroz especial" /></label>
            <label className="block text-xs font-semibold">Descripción (opcional)<textarea rows="2" className="input mt-1 font-normal" maxLength={200} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value.slice(0, 200) })} /></label>
            <label className="block text-xs font-semibold">Precio (opcional)<span className="relative mt-1 block"><span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-normal text-muted">$</span><input type="text" inputMode="numeric" className="input !pl-7 font-normal" value={formatThousands(editing.price)} onChange={(e) => setEditing({ ...editing, price: onlyDigits(e.target.value, 7).replace(/^0+(?=\d)/, '') })} placeholder="0" /></span></label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={editing.available !== false} onChange={(e) => setEditing({ ...editing, available: e.target.checked })} className="accent-ruby" /> Disponible</label>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>Cancelar</button>
              <button type="button" className="btn btn-primary" onClick={saveOption}>Guardar opción</button>
            </div>
          </div>
        </Modal>
      )}

      {newCategory && (
        <Modal title="Agregar categoría" onClose={() => setNewCategory(null)}>
          <div className="space-y-4">
            <label className="block text-xs font-semibold">Nombre de la categoría
              <input className="input mt-1 font-normal" maxLength={40} value={newCategory.label} onChange={(e) => setNewCategory({ ...newCategory, label: e.target.value.slice(0, 40) })} placeholder="Ej. Postres" autoFocus />
            </label>
            <div>
              <p className="mb-2 text-xs font-semibold">Ícono <span className="font-normal text-muted">(si no eliges, se toma del nombre)</span></p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Ícono de la categoría">
                {Object.entries(CATEGORY_ICONS).map(([key, { label }]) => {
                  const on = newCategory.icon === key
                  return (
                    <button key={key} type="button" role="radio" aria-checked={on} aria-label={label} title={label} onClick={() => setNewCategory({ ...newCategory, icon: on ? '' : key })} className={`grid h-11 w-11 place-items-center rounded-lg border text-ruby transition ${on ? 'border-ruby bg-blush' : 'border-line hover:border-ruby/40'}`}>
                      <CategoryIcon meta={{ icon: key }} size={20} />
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-outline" onClick={() => setNewCategory(null)}>Cancelar</button>
              <button type="button" className="btn btn-primary" onClick={addCategory}><FiPlus /> Agregar categoría</button>
            </div>
          </div>
        </Modal>
      )}
      {confirmUI}
    </section>
  )
}
