/* =========================================================
   UTILIDADES PARA EL MENÚ Y SUS CATEGORÍAS
   ========================================================= */

export const CATEGORIES = [
  { key: 'arroces', label: 'Arroces', singular: 'Arroz', emoji: '🍚' },
  { key: 'ensaladas', label: 'Ensaladas', singular: 'Ensalada', emoji: '🥗' },
  { key: 'proteinas', label: 'Proteínas', singular: 'Proteína', emoji: '🍗' }
]

export const DEFAULT_CATEGORY_META = CATEGORIES.map(({ key, label, singular, emoji }) => ({ key, label, singular, emoji }))

export function makeId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `opcion_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function normalizeOption(option) {
  if (!option) return null
  return {
    id: option.id || makeId(),
    name: String(option.name || ''),
    description: String(option.description || ''),
    price: option.price === '' || option.price == null ? '' : Number(option.price),
    available: option.available !== false
  }
}

const isSlug = (value) => typeof value === 'string' && /^[a-z0-9_-]+$/.test(value)

/* Todas las llaves posibles, excepto las marcadas como eliminadas. */
export function categoryKeys(categories, items, meta) {
  const deleted = new Set(
    (Array.isArray(meta) ? meta : [])
      .filter((c) => c?.deleted === true)
      .map((c) => c.key)
  )

  const keys = new Set(
    DEFAULT_CATEGORY_META.map((c) => c.key).filter((k) => !deleted.has(k))
  )

  if (Array.isArray(meta)) {
    meta.forEach((c) => {
      if (c?.key && !deleted.has(c.key)) keys.add(c.key)
    })
  }
  if (categories && typeof categories === 'object') {
    Object.keys(categories).forEach((k) => {
      if (!deleted.has(k)) keys.add(k)
    })
  }
  if (Array.isArray(items)) {
    items.forEach((item) => {
      if (isSlug(item?.category) && !deleted.has(item.category)) keys.add(item.category)
    })
  }
  return [...keys]
}

export function emptyCategories(categories, items, meta) {
  return categoryKeys(categories, items, meta).reduce((acc, key) => {
    acc[key] = []
    return acc
  }, {})
}

export function isCustomCategory(item, meta) {
  const key = item?.category
  if (!isSlug(key)) return false

  const allKeys = new Set([
    ...DEFAULT_CATEGORY_META.map((c) => c.key),
    ...(Array.isArray(meta) ? meta.map((c) => c?.key).filter(Boolean) : [])
  ])
  return allKeys.has(key) || categoryKeys(undefined, [item], meta).includes(key)
}

export function itemsToCategories(items, meta) {
  return categoryKeys(undefined, items, meta).reduce((result, key) => {
    result[key] = (Array.isArray(items) ? items : [])
      .filter((item) => item?.category === key)
      .map(normalizeOption)
      .filter(Boolean)
    return result
  }, {})
}

export function categoriesToItems(categories, meta) {
  const source = normalizeCategories(categories, undefined, meta)
  return categoryKeys(categories, undefined, meta).flatMap((key) =>
    (source[key] || []).map((option) => ({
      id: option.id,
      name: option.name,
      description: option.description,
      price: option.price === '' || !Number(option.price) ? 0 : Number(option.price),
      available: option.available,
      category: key
    }))
  )
}

/* "items" es la fuente de verdad; el mapa categories se respeta si no hay items. */
export function normalizeCategories(categories, items, meta) {
  const fromItems = itemsToCategories(items, meta)
  const source = categories || {}

  return categoryKeys(source, items, meta).reduce((result, key) => {
    result[key] = fromItems[key]?.length
      ? fromItems[key]
      : Array.isArray(source[key])
      ? source[key].map(normalizeOption).filter(Boolean)
      : []
    return result
  }, {})
}

const humanize = (key) => key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ')

export function getCategoryList(meta, categories, items) {
  const saved = Array.isArray(meta) ? meta : []
  return categoryKeys(categories, items, saved).map((key) => {
    const found = saved.find((c) => c?.key === key)
    const base = DEFAULT_CATEGORY_META.find((c) => c.key === key)
    const label = found?.label || base?.label || humanize(key)
    const emoji = found?.emoji || base?.emoji || '🍽️'
    const singular = found?.singular || base?.singular || label.replace(/s$/, '')
    return { key, label, emoji, ...(found?.icon ? { icon: found.icon } : {}), singular, placeholder: `Buscar ${label.toLowerCase()}...` }
  })
}

export function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || `categoria_${Date.now()}`
}

export function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function filterOptions(options, query) {
  const list = Array.isArray(options) ? options : []
  const search = normalizeText(query)
  if (!search) return list
  return list.filter((option) =>
    normalizeText(option?.name).includes(search) ||
    normalizeText(option?.description).includes(search)
  )
}
