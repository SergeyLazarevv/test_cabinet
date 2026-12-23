import type { Order, Stage, Item } from '../api'

type Source = Pick<Order, 'number' | 'payer' | 'invoice'> & {
  items: (Omit<Item, 'status'> & { status: string })[]
}

export function snapshot(source: Source, stage: Stage): Order {
  const initial = stage === 'received'
  const items = source.items.map((row): Item => {
    if (initial)
      return {
        ...row,
        supplierName: null,
        supplierSku: null,
        unitPriceKopecks: null,
        lineTotalKopecks: null,
        shippingEta: null,
        status: 'pending',
      }
    if (row.status === 'matched') return { ...row, status: 'matched' }
    return { ...row, status: stage === 'matching' ? 'pending' : 'unavailable' }
  })
  const matched = items.filter((i) => i.status === 'matched')
  return {
    number: source.number,
    payer: source.payer,
    stage,
    items,
    totalCount: items.length,
    processedCount: matched.length,
    totalKopecks: matched.length
      ? matched.reduce((sum, i) => sum + (i.lineTotalKopecks ?? 0), 0)
      : null,
    paymentStatus: initial ? 'none' : stage === 'confirmed' ? 'paid' : 'unpaid',
    invoice: initial ? null : source.invoice,
  }
}
