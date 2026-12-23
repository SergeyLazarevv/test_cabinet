import type { Order, Suggestion } from '../api'
import source from './order.json' with { type: 'json' }

const sizes = [50, 75, 110, 160, 200]
const products = [
  ...sizes.flatMap((d) => [1, 2, 3].map((length) => 'Труба ПВХ SN4 DN' + d + ', ' + length + ' м')),
  ...sizes.flatMap((d) => [15, 30, 45, 87].map((angle) => 'Отвод ПВХ DN' + d + ' ' + angle + '°')),
  ...sizes.flatMap((d) =>
    ['Тройник ПВХ', 'Муфта соединительная', 'Хомут для трубы', 'Ревизия ПВХ', 'Заглушка ПВХ'].map(
      (name) => name + ' DN' + d,
    ),
  ),
  'Цемент М500, 50 кг',
  'Штукатурка гипсовая, 30 кг',
  'Клей плиточный, 25 кг',
  'Грунтовка, 10 л',
  'Герметик силиконовый, 280 мл',
]
export const catalog: Suggestion[] = [
  ...source.items.map((i) => ({
    name: i.clientName,
    unit: i.unit,
    sku: i.supplierSku ?? undefined,
    recent: false,
  })),
  ...products.map((name) => ({ name, unit: 'шт.', recent: false })),
  ...[
    'Кабель ВВГнг 3×2,5',
    'Кабель ВВГнг 3×1,5',
    'Шланг армированный 25 мм',
    'Лента уплотнительная',
    'Профиль алюминиевый 20×20',
  ].map((name) => ({ name, unit: 'м', recent: false })),
  ...['Песок строительный', 'Щебень 5–20 мм', 'Бетон М300'].map((name) => ({
    name,
    unit: 'м³',
    recent: false,
  })),
]
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/ду/g, 'dn')
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]+/g, ' ')
export function suggestions(query: string, orders: Order[]) {
  const tokens = normalize(query).split(' ').filter(Boolean)
  const unique = new Map<string, Suggestion>()
  const recent = orders.flatMap((o) =>
    o.items.map((i) => ({
      name: i.clientName,
      unit: i.unit,
      recent: true,
      sku: i.supplierSku ?? undefined,
    })),
  )
  for (const item of [...recent, ...catalog]) {
    const key = item.name.toLowerCase() + '|' + item.unit
    const prior = unique.get(key)
    if (!prior) unique.set(key, item)
    else if (!prior.sku && item.sku) prior.sku = item.sku
  }
  return [...unique.values()]
    .filter((i) => {
      const searchable = normalize(i.name + ' ' + (i.sku ?? ''))
      return tokens.every((token) => searchable.includes(token))
    })
    .slice(0, 8)
}
