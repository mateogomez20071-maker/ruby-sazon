/*
 * Ícono de cada categoría del menú, de una sola familia (Lucide, mismo
 * trazo que el resto de íconos). Reemplaza los emojis y el ✓ genérico.
 * Si la categoría no trae un ícono elegido, se deduce de su nombre.
 */
import { LuCakeSlice, LuCupSoda, LuDrumstick, LuFish, LuSalad, LuSoup, LuUtensils, LuWheat } from 'react-icons/lu'

export const CATEGORY_ICONS = {
  arroz: { Icon: LuWheat, label: 'Arroz y granos' },
  proteina: { Icon: LuDrumstick, label: 'Carnes y proteínas' },
  ensalada: { Icon: LuSalad, label: 'Ensaladas' },
  sopa: { Icon: LuSoup, label: 'Sopas y caldos' },
  pescado: { Icon: LuFish, label: 'Pescados' },
  postre: { Icon: LuCakeSlice, label: 'Postres' },
  bebida: { Icon: LuCupSoda, label: 'Bebidas' },
  otro: { Icon: LuUtensils, label: 'Otros' }
}

const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const GUESS = [
  ['arroz', /arro[zc]|grano|frijol|lenteja/],
  ['proteina', /protein|carne|pollo|cerdo|res\b|chicharr|asado/],
  ['ensalada', /ensalad|verdur|vegetal/],
  ['sopa', /sopa|caldo|crema|sancocho/],
  ['pescado', /pescad|marisc|mojarra|atun/],
  ['postre', /postre|dulce|torta|pastel/],
  ['bebida', /bebida|jugo|refresco|limonada|cafe/]
]

export function categoryIconKey(meta) {
  if (meta?.icon && CATEGORY_ICONS[meta.icon]) return meta.icon
  const text = plain(`${meta?.key || ''} ${meta?.label || ''}`)
  return GUESS.find(([, re]) => re.test(text))?.[0] || 'otro'
}

export default function CategoryIcon({ meta, size = 18, className = '' }) {
  const { Icon } = CATEGORY_ICONS[categoryIconKey(meta)]
  return <Icon size={size} className={className} aria-hidden />
}
