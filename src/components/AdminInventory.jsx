import { useMemo, useRef, useState } from 'react'
import { FiPlus, FiSearch, FiTrash2 } from 'react-icons/fi'
import { FilterChips } from './adminShared'
import { onlyDigits, toDate, todayLocal } from '../lib/data'
import { INVENTORY, createOwned, deleteOwned, saveErrorMessage, updateOwned } from '../services/ownerData'

export const INVENTORY_TYPES = {
  insumos: { label: 'Insumos', prefix: null, help: 'Productos con los que trabajas. Solo el nombre, sin cantidades.' },
  herramientas: { label: 'Herramientas', prefix: 'HER', help: 'Utensilios y equipos de cocina con su cantidad.' },
  mobiliario: { label: 'Mobiliario', prefix: 'MOB', help: 'Lo que alquilas en los eventos. Estas cantidades limitan lo que se puede asignar a cada evento.' }
}

/* Limpieza de cada columna mientras se escribe. */
const cleanCode = (v) => String(v).toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20)
const cleanName = (v) => String(v).slice(0, 150)
const cleanQty = (v) => onlyDigits(v, 5).replace(/^0+(?=\d)/, '')

/* Siguiente código libre: MOB-001, MOB-002… */
export function nextCode(items, prefix) {
  const max = items.reduce((m, i) => {
    const n = Number(String(i.code || '').replace(/^\D+-?/, ''))
    return String(i.code || '').startsWith(prefix) && n > m ? n : m
  }, 0)
  return `${prefix}-${String(max + 1).padStart(3, '0')}`
}

const byCreated = (a, b) => (toDate(a.createdAt)?.getTime() || Infinity) - (toDate(b.createdAt)?.getTime() || Infinity)

/* Unidades de cada mueble comprometidas en eventos desde hoy. */
export function reservedUpcoming(events) {
  const hoy = todayLocal()
  const map = {}
  for (const e of events) {
    if (!e.services?.mobiliario || !e.date || e.date < hoy) continue
    for (const f of e.furniture || []) map[f.itemId] = (map[f.itemId] || 0) + Number(f.quantity || 0)
  }
  return map
}

/*
 * Celda editable de la hoja. Guarda al salir de la celda o con Enter
 * (y baja a la fila siguiente, como en una hoja de cálculo). Escape deshace.
 */
function Cell({ value, onCommit, numeric = false, sanitize = (v) => v, maxLength, placeholder, col, row, align = 'left', mono }) {
  const [draft, setDraft] = useState(value ?? '')
  const [prev, setPrev] = useState(value)
  if (value !== prev) { setPrev(value); setDraft(value ?? '') }

  function commit() {
    const v = numeric ? draft : String(draft).trim()
    if (String(v) !== String(value ?? '')) onCommit(v, () => setDraft(value ?? ''))
  }

  function onKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault()
      e.currentTarget.blur()
      const next = document.querySelector(`[data-sheet-cell="${col}-${row + 1}"]`)
      next?.focus()
    }
    if (e.key === 'Escape') { setDraft(value ?? ''); e.currentTarget.blur() }
  }

  return (
    <input
      data-sheet-cell={`${col}-${row}`}
      type="text"
      inputMode={numeric ? 'numeric' : undefined}
      maxLength={maxLength}
      value={draft}
      placeholder={placeholder}
      onChange={(e) => setDraft(sanitize(e.target.value))}
      onBlur={commit}
      onKeyDown={onKeyDown}
      aria-label={placeholder}
      className={`h-full w-full bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-muted/50 focus:bg-white focus:ring-2 focus:ring-inset focus:ring-ruby/40 ${align === 'right' ? 'text-right' : ''} ${mono ? 'font-mono text-xs' : ''}`}
    />
  )
}

export default function AdminInventory({ items, setItems, events, ownerId, notify, confirm }) {
  const [type, setType] = useState('insumos')
  const [search, setSearch] = useState('')
  const [newRow, setNewRow] = useState({ code: '', name: '', quantity: '' })
  const newNameRef = useRef(null)
  const conf = INVENTORY_TYPES[type]
  const withQty = type !== 'insumos'

  const ofType = useMemo(() => items.filter((i) => i.type === type).sort(byCreated), [items, type])
  const reserved = useMemo(() => reservedUpcoming(events), [events])
  const q = search.trim().toLowerCase()
  const rows = q ? ofType.filter((i) => `${i.code || ''} ${i.name}`.toLowerCase().includes(q)) : ofType
  const counts = Object.fromEntries(Object.keys(INVENTORY_TYPES).map((k) => [k, items.filter((i) => i.type === k).length]))
  const totalUnits = ofType.reduce((s, i) => s + Number(i.quantity || 0), 0)

  async function save(item, field, raw, revert) {
    let value = raw
    if (field === 'name' && !value) { notify('El producto necesita un nombre.', 'error'); return revert() }
    if (field === 'quantity') {
      value = Number(raw)
      if (raw === '' || !Number.isInteger(value) || value < 0) { notify('La cantidad debe ser un número entero de 0 en adelante.', 'error'); return revert() }
    }
    if (field === 'code') {
      value = String(raw).toUpperCase()
      if (value && ofType.some((i) => i.id !== item.id && String(i.code).toUpperCase() === value)) {
        notify(`El ID ${value} ya existe.`, 'error'); return revert()
      }
    }
    const before = items
    setItems((l) => l.map((i) => i.id === item.id ? { ...i, [field]: value } : i))
    try {
      await updateOwned(INVENTORY, item.id, { [field]: value })
    } catch (e) {
      console.error(e)
      setItems(before)
      notify(saveErrorMessage(e, 'guardar el cambio'), 'error')
    }
  }

  async function add() {
    const name = newRow.name.trim()
    if (!name) { newNameRef.current?.focus(); return }
    const data = { type, name }
    if (withQty) {
      const quantity = newRow.quantity === '' ? 0 : Number(newRow.quantity)
      if (!Number.isInteger(quantity) || quantity < 0) return notify('La cantidad debe ser un número entero de 0 en adelante.', 'error')
      const code = (newRow.code.trim() || nextCode(ofType, conf.prefix)).toUpperCase()
      if (ofType.some((i) => String(i.code).toUpperCase() === code)) return notify(`El ID ${code} ya existe.`, 'error')
      Object.assign(data, { code, quantity })
    }
    try {
      const created = await createOwned(INVENTORY, ownerId, data)
      setItems((l) => [...l, created])
      setNewRow({ code: '', name: '', quantity: '' })
      newNameRef.current?.focus()
    } catch (e) {
      console.error(e)
      notify(saveErrorMessage(e, 'agregar el producto'), 'error')
    }
  }

  async function remove(item) {
    const extra = type === 'mobiliario' && reserved[item.id] ? ` Está asignado a eventos próximos (${reserved[item.id]} unidades); esos eventos conservarán el nombre.` : ''
    if (!(await confirm(`¿Eliminar "${item.name}" del inventario?${extra}`, { title: 'Eliminar producto' }))) return
    try {
      await deleteOwned(INVENTORY, item.id)
      setItems((l) => l.filter((i) => i.id !== item.id))
    } catch (e) {
      console.error(e)
      notify(saveErrorMessage(e, 'eliminar el producto'), 'error')
    }
  }

  const onNewKey = (e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }
  const cols = withQty
    ? ['#', 'ID', 'Producto', 'Cantidad', ...(type === 'mobiliario' ? ['En eventos próximos'] : []), '']
    : ['#', 'Producto', '']
  const cellBorder = 'border-r border-line last:border-r-0'

  return <>
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-serif text-3xl text-ruby">Inventario</h2>
        <p className="mt-1 text-xs text-muted">Haz clic en una celda para editarla. Se guarda al salir de la celda o con Enter.</p>
      </div>
      <label className="relative block w-full max-w-xs">
        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Buscar en ${conf.label.toLowerCase()}…`} aria-label="Buscar en el inventario" className="input !bg-white !py-2 !pl-9" />
      </label>
    </div>

    <FilterChips
      label="Apartado del inventario"
      value={type}
      onChange={(k) => { setType(k); setSearch(''); setNewRow({ code: '', name: '', quantity: '' }) }}
      options={Object.entries(INVENTORY_TYPES).map(([k, t]) => [k, t.label, counts[k]])}
    />
    <p className="-mt-1 mb-4 text-xs text-muted">{conf.help}</p>

    <div className="card overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead className="bg-sage">
          <tr>
            {cols.map((c, n) => (
              <th key={n} className={`${cellBorder} px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-ruby ${c === '#' ? 'w-12 text-center' : ''} ${c === 'ID' ? 'w-32' : ''} ${c === 'Cantidad' || c === 'En eventos próximos' ? 'w-40 !text-right' : ''} ${c === '' ? 'w-12' : ''}`}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((item, n) => (
            <tr key={item.id} className="group border-t border-line">
              <td className={`${cellBorder} bg-cream/60 px-2 text-center text-[11px] text-muted`}>{n + 1}</td>
              {withQty && <td className={cellBorder}><Cell col="code" row={n} mono sanitize={cleanCode} maxLength={20} value={item.code} placeholder="ID" onCommit={(v, r) => save(item, 'code', v, r)} /></td>}
              <td className={cellBorder}><Cell col="name" row={n} sanitize={cleanName} maxLength={150} value={item.name} placeholder="Producto" onCommit={(v, r) => save(item, 'name', v, r)} /></td>
              {withQty && <td className={cellBorder}><Cell col="qty" row={n} numeric sanitize={cleanQty} maxLength={5} align="right" value={item.quantity ?? 0} placeholder="Cantidad" onCommit={(v, r) => save(item, 'quantity', v, r)} /></td>}
              {type === 'mobiliario' && (
                <td className={`${cellBorder} px-3 text-right text-xs ${reserved[item.id] > Number(item.quantity || 0) ? 'font-semibold text-red-700' : 'text-muted'}`}>
                  {reserved[item.id] || 0}
                </td>
              )}
              <td className="px-2 text-center">
                <button type="button" onClick={() => remove(item)} aria-label={`Eliminar ${item.name}`} className="rounded p-1.5 text-muted opacity-40 transition hover:bg-rose-50 hover:text-red-700 group-hover:opacity-100 focus:opacity-100"><FiTrash2 /></button>
              </td>
            </tr>
          ))}

          {/* Fila para agregar */}
          {!q && (
            <tr className="border-t border-dashed border-ruby/30 bg-blush/30">
              <td className={`${cellBorder} px-2 text-center text-ruby`}><FiPlus className="mx-auto" aria-hidden /></td>
              {withQty && (
                <td className={cellBorder}>
                  <input value={newRow.code} maxLength={20} onChange={(e) => setNewRow((r) => ({ ...r, code: cleanCode(e.target.value) }))} onKeyDown={onNewKey} placeholder={nextCode(ofType, conf.prefix)} aria-label="ID del nuevo producto (opcional)" className="w-full bg-transparent px-3 py-2.5 font-mono text-xs outline-none placeholder:text-muted/50 focus:bg-white focus:ring-2 focus:ring-inset focus:ring-ruby/40" />
                </td>
              )}
              <td className={cellBorder}>
                <input ref={newNameRef} value={newRow.name} maxLength={150} onChange={(e) => setNewRow((r) => ({ ...r, name: cleanName(e.target.value) }))} onKeyDown={onNewKey} placeholder="Escribe un producto nuevo y presiona Enter…" aria-label="Nombre del nuevo producto" className="w-full bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-muted/60 focus:bg-white focus:ring-2 focus:ring-inset focus:ring-ruby/40" />
              </td>
              {withQty && (
                <td className={cellBorder}>
                  <input type="text" inputMode="numeric" maxLength={5} value={newRow.quantity} onChange={(e) => setNewRow((r) => ({ ...r, quantity: cleanQty(e.target.value) }))} onKeyDown={onNewKey} placeholder="0" aria-label="Cantidad del nuevo producto" className="w-full bg-transparent px-3 py-2.5 text-right text-sm outline-none placeholder:text-muted/50 focus:bg-white focus:ring-2 focus:ring-inset focus:ring-ruby/40" />
                </td>
              )}
              {type === 'mobiliario' && <td className={cellBorder} />}
              <td className="px-2 text-center">
                <button type="button" onClick={add} aria-label="Agregar producto" className="rounded bg-ruby p-1.5 text-white hover:bg-ruby-dark"><FiPlus /></button>
              </td>
            </tr>
          )}

          {q && !rows.length && (
            <tr><td colSpan={cols.length} className="p-6 text-center text-muted">Nada coincide con "{search}".</td></tr>
          )}
        </tbody>
      </table>
    </div>

    <p className="mt-3 text-right text-[11px] text-muted">
      {ofType.length} {ofType.length === 1 ? 'producto' : 'productos'}
      {withQty && ` · ${totalUnits} unidades en total`}
    </p>
  </>
}
