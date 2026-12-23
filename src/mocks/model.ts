import type { Order, Stage, Item, Draft, RequestLine, Action, OrderEvent } from '../api'
import source from './order.json' with { type: 'json' }
import history from './history.json' with { type: 'json' }

export const payer = source.payer
const manager = { name: 'Анна Волкова', email: 'manager@example.com' }
const defaultDelivery = { method: 'delivery' as const, address: payer.address, date: '' }
const warehouse = 'Подольск, склад «Южный»'
const shipment = (destination: string) => ({
  sender: 'ООО «Гектор Снабжение»',
  origin: warehouse,
  destination,
})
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
    ['delivery', 'pickup'].includes(d.delivery?.method) &&
    typeof d.delivery.address === 'string' &&
    d.delivery.address.trim().length > 0 &&
    d.delivery.address.length <= 250 &&
    typeof d.delivery.date === 'string' &&
    (!d.delivery.date ||
      (/^\d{4}-\d{2}-\d{2}$/.test(d.delivery.date) &&
        Number.isFinite(Date.parse(d.delivery.date)) &&
        new Date(d.delivery.date).toISOString().slice(0, 10) === d.delivery.date)) &&
    d.items.every(
      (i: RequestLine) =>
        typeof i?.clientName === 'string' &&
        i.clientName.trim() &&
        i.clientName.length <= 250 &&
        typeof i.unit === 'string' &&
        i.unit.trim() &&
        i.unit.length <= 15 &&
        Number.isInteger(i.quantity) &&
        i.quantity > 0 &&
        i.quantity <= 1e7,
    )
  )
}

export function submittedOrder(d: Submission, now = Date.now()): Order {
  const stage = now - Date.parse(d.createdAt) >= matchAfter ? 'matching' : 'received'
  const events: OrderEvent[] = [{ stage: 'received', at: d.createdAt }]
  if (stage === 'matching')
    events.push({ stage, at: new Date(Date.parse(d.createdAt) + matchAfter).toISOString() })
  return {
    manager,
    messages: [],
    events,
    delivery: d.delivery ?? defaultDelivery,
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
    const pending = stage === 'matching' || stage === 'approval'
    const steps: Stage[] = ['received', 'matching', 'approval', 'shipping', 'transit', 'delivered']
    const hours = [0, 0.5, 4, 24, 36, 72]
    const events = steps.slice(0, steps.indexOf(stage as Stage) + 1).map((step, i) => ({
      stage: step,
      at: new Date(Date.parse(createdAt) + hours[i] * 3600000).toISOString(),
    }))
    return {
      number,
      createdAt,
      stage: stage as Stage,
      events,
      manager,
      messages: [],
      delivery: defaultDelivery,
      items,
      payer,
      comment: '',
      totalCount: items.length,
      processedCount: items.filter((i) => i.status === 'matched').length,
      totalKopecks: items.reduce((sum, i) => sum + (i.lineTotalKopecks ?? 0), 0),
      paymentStatus: pending ? 'unpaid' : 'paid',
      invoice: { number, filename, url: base + 'materials/' + filename },
      shipment: pending ? null : shipment(payer.address),
    }
  })
}

export function applyAction(order: Order, action: Action, at: string): Order | null {
  if (!action || !['approve', 'revise', 'message'].includes(action.kind)) return null
  if (
    action.kind !== 'approve' &&
    (typeof action.text !== 'string' || !action.text.trim() || action.text.length > 1000)
  )
    return null
  const next = { ...order, events: [...order.events], messages: [...order.messages] }
  if (action.kind === 'message') {
    next.messages.push(
      { author: 'buyer', at, text: action.text.trim() },
      {
        author: 'manager',
        at,
        text: 'Сообщение получено. Уточню детали по заявке № ' + order.number + '.',
      },
    )
    return next
  }
  if (order.stage !== 'approval') return null
  if (action.kind === 'approve') {
    next.stage = 'shipping'
    next.shipment = shipment(next.delivery.address)
    next.events.push({ stage: 'shipping', at, note: 'Предложение согласовано покупателем' })
  } else {
    next.stage = 'matching'
    next.events.push({ stage: 'matching', at, note: 'Запрошены изменения · ' + action.text.trim() })
    next.messages.push({ author: 'buyer', at, text: action.text.trim() })
    next.invoice = null
    next.paymentStatus = 'none'
    next.totalKopecks = null
    next.processedCount = 0
    next.items = next.items.map((i) => ({
      ...i,
      status: 'pending',
      supplierName: null,
      supplierSku: null,
      shippingEta: null,
      lineTotalKopecks: null,
      unitPriceKopecks: null,
    }))
  }
  return next
}
