import type { Order, Shipment, Stage, Item, Draft, RequestLine, Action, OrderEvent } from '../api'
import source from './order.json' with { type: 'json' }
import history from './history.json' with { type: 'json' }

export const payer = source.payer
const manager = { name: 'Анна Волкова', email: 'manager@example.com' }
const defaultDelivery = { method: 'delivery' as const, address: payer.address, date: '' }
const warehouse = 'Подольск, склад «Южный»'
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
      shipmentId: null,
      buyerDecision: null,
      supplierCompany: null,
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
    shipments: [],
  }
}

const polymer = 'ООО «ПолимерТрейд»'
const plumbing = 'ООО «СантехКомплект»'
const hub = 'ООО «Гектор Снабжение»'
const supplies: Record<string, Shipment[]> = {
  '853933': [
    {
      id: 'PT-853933-1',
      supplier: polymer,
      sender: polymer,
      origin: 'Москва, склад «Юг»',
      destination: payer.address,
      status: 'transit',
      itemIds: [1, 3],
      carrier: 'Деловые Линии',
      tracking: 'PT-853933-1',
      dispatch: '24 декабря 2026 г.',
      eta: '25 декабря 2026 г.',
    },
    {
      id: 'GK-853933-2',
      supplier: plumbing,
      sender: hub,
      origin: warehouse,
      destination: payer.address,
      status: 'shipping',
      itemIds: [2, 4, 5],
      carrier: 'ПЭК',
      tracking: null,
      dispatch: '25 декабря 2026 г.',
      eta: '26 декабря 2026 г.',
    },
  ],
  '853862': [
    {
      id: 'GK-853862-1',
      supplier: plumbing,
      sender: hub,
      origin: warehouse,
      destination: payer.address,
      status: 'shipping',
      itemIds: [4, 5, 6],
      carrier: 'ПЭК',
      tracking: null,
      dispatch: '25 декабря 2026 г.',
      eta: '26 декабря 2026 г.',
    },
  ],
  '853791': [
    {
      id: 'GK-853791-1',
      supplier: polymer,
      sender: hub,
      origin: warehouse,
      destination: payer.address,
      status: 'transit',
      itemIds: [1, 3],
      carrier: 'Деловые Линии',
      tracking: 'GK-853791-1',
      dispatch: '19 декабря 2026 г.',
      eta: '25 декабря 2026 г.',
    },
  ],
  '853210': [
    {
      id: 'GK-853210-1',
      supplier: plumbing,
      sender: hub,
      origin: warehouse,
      destination: payer.address,
      status: 'delivered',
      itemIds: [2, 6, 7, 9],
      carrier: 'ПЭК',
      tracking: 'GK-853210-1',
      dispatch: '7 декабря 2026 г.',
      eta: '8 декабря 2026 г.',
    },
  ],
}
export function historyOrders(base: string): Order[] {
  return history.map(({ number, createdAt, stage, ids }) => {
    const shipments = supplies[number] ?? []
    const items = source.items
      .filter((i) => ids.includes(i.id))
      .map((i): Item => {
        const parcel = shipments.find((s) => s.itemIds.includes(i.id))
        const status: Item['status'] =
          parcel?.status ??
          (!i.supplierName
            ? 'unavailable'
            : stage === 'approval' || i.id === 9
              ? 'proposed'
              : 'awaiting')
        return {
          ...i,
          status,
          shipmentId: parcel?.id ?? null,
          supplierCompany: parcel?.supplier ?? (i.supplierName ? plumbing : null),
          buyerDecision: parcel || status === 'awaiting' ? 'approved' : null,
          shippingEta: parcel
            ? null
            : status === 'awaiting'
              ? 'Поступление до 28 декабря 2026 г.'
              : (i.shippingEta?.replace('после оплаты', 'после согласования') ?? null),
        }
      })
    const filename = 'invoice-' + number + (stage === 'delivered' ? '-v3' : '') + '.pdf'
    const steps: Stage[] =
      stage === 'partial'
        ? ['received', 'matching', 'partial']
        : ['received', 'matching', 'approval', 'shipping', 'transit', 'delivered']
    const hours = [0, 0.5, stage === 'partial' ? 24 : 4, 24, number === '853791' ? 30 : 36, 72]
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
      shipments,
      payer,
      comment: '',
      totalCount: items.length,
      processedCount: items.filter((i) => i.supplierName).length,
      totalKopecks: items.reduce((sum, i) => sum + (i.lineTotalKopecks ?? 0), 0),
      paymentStatus: stage === 'delivered' ? 'paid' : 'none',
      invoice:
        stage === 'delivered' ? { number, filename, url: base + 'materials/' + filename } : null,
    }
  })
}

export function applyAction(order: Order, action: Action, at: string): Order | null {
  if (action?.kind === 'approveItems' || action?.kind === 'declineItem') {
    if (order.stage !== 'partial') return null
    const ids = action.kind === 'approveItems' ? action.itemIds : [action.itemId]
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.some(
        (id) =>
          !order.items.some(
            (i) =>
              i.id === id &&
              (i.status === 'proposed' || i.status === 'unavailable') &&
              i.buyerDecision !== 'approved' &&
              i.buyerDecision !== 'declined',
          ),
      )
    )
      return null
    const decision = action.kind === 'approveItems' ? 'approved' : 'declined'
    if (
      action.kind === 'approveItems' &&
      ids.some((id) => order.items.find((i) => i.id === id)?.status !== 'proposed')
    )
      return null
    if (action.kind === 'declineItem' && (!action.text?.trim() || action.text.length > 1000))
      return null
    return {
      ...order,
      items: order.items.map((i) =>
        ids.includes(i.id)
          ? {
              ...i,
              buyerDecision: decision,
              status: decision === 'approved' ? 'awaiting' : 'unavailable',
              shippingEta: null,
              buyerNote: action.kind === 'declineItem' ? action.text : undefined,
            }
          : i,
      ),
      events: [
        ...order.events,
        {
          stage: order.stage,
          at,
          note:
            decision === 'approved'
              ? 'Согласованы позиции: ' + ids.join(', ')
              : 'Решение по позиции ' +
                ids[0] +
                ': ' +
                (action.kind === 'declineItem' ? action.text : ''),
        },
      ],
    }
  }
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
    next.items = next.items.map((i) => ({ ...i, status: 'shipping', buyerDecision: 'approved' }))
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
      supplierCompany: null,
      supplierName: null,
      supplierSku: null,
      shippingEta: null,
      lineTotalKopecks: null,
      unitPriceKopecks: null,
    }))
  }
  return next
}
