import type { Order, Stage, Item, Draft, RequestLine } from '../api'
import source from './order.json' with { type: 'json' }
import history from './history.json' with { type: 'json' }

export const payer = source.payer
export const matchAfter = 30_000
export interface Submission extends Draft {
  number: string
  createdAt: string
}

export function validDraft(d: Draft) {
  return (
    Array.isArray(d?.items) &&
    d.items.length > 0 &&
    d.items.length <= 100 &&
    typeof d.comment === 'string' &&
    d.comment.length <= 1000 &&
    d.items.every(
      (i: RequestLine) =>
        typeof i?.clientName === 'string' &&
        i.clientName.trim() &&
        i.clientName.length <= 250 &&
        typeof i.unit === 'string' &&
        i.unit.trim() &&
        i.unit.length <= 15 &&
        Number.isFinite(i.quantity) &&
        i.quantity > 0 &&
        i.quantity <= 1e7,
    )
  )
}

export function submittedOrder(d: Submission, now = Date.now()): Order {
  const stage = now - Date.parse(d.createdAt) >= matchAfter ? 'matching' : 'received'
  return {
    number: d.number,
    createdAt: d.createdAt,
    comment: d.comment,
    payer,
    stage,
    items: d.items.map(({ clientName, quantity, unit }, index) => ({
      id: index + 1,
      clientName,
      quantity,
      unit,
      status: 'pending',
      supplierName: null,
      supplierSku: null,
      unitPriceKopecks: null,
      lineTotalKopecks: null,
      shippingEta: null,
    })),
    totalCount: d.items.length,
    processedCount: 0,
    totalKopecks: null,
    paymentStatus: 'none',
    invoice: null,
    shipment: null,
  }
}

export function historyOrders(base: string): Order[] {
  return history.map(({ number, createdAt, stage, ids }) => {
    const items = source.items.filter((i) => ids.includes(i.id)) as Item[]
    const filename = 'invoice-' + number + '.pdf'
    const pending = stage === 'matching'
    return {
      number,
      createdAt,
      stage: stage as Stage,
      items,
      payer,
      comment: '',
      totalCount: items.length,
      processedCount: items.filter((i) => i.status === 'matched').length,
      totalKopecks: items.reduce((sum, i) => sum + (i.lineTotalKopecks ?? 0), 0),
      paymentStatus: pending ? 'unpaid' : 'paid',
      invoice: { number, filename, url: base + 'materials/' + filename },
      shipment: pending
        ? null
        : {
            sender: 'ООО «Гектор Снабжение»',
            origin: 'Подольск, склад «Южный»',
            destination: payer.address,
          },
    }
  })
}
