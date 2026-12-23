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
      shipmentId: null,
      buyerDecision: null,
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
    shipments: [],
  }
}

export function historyOrders(base: string): Order[] {
  return history.map(({ number, createdAt, stage, ids }) => {
    const shippingByOrder: Record<string, string> = {
      '853862': 'Отгрузка запланирована на 25 декабря 2026 г.',
      '853791': 'Отгружено 19 декабря 2026 г.',
      '853210': 'Отгружено 7 декабря 2026 г.',
    }
    const items = source.items
      .filter((i) => ids.includes(i.id))
      .map((i) => ({
        ...i,
        shippingEta: shippingByOrder[number] ?? i.shippingEta,
      })) as Item[]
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
      items: items.map((i) =>
        number === '853933'
          ? {
              ...i,
              shippingEta:
                i.id === 1 || i.id === 3
                  ? 'Отгружено 24 декабря 2026 г.'
                  : i.id === 2 || i.id === 4 || i.id === 5
                    ? 'Отгрузка 25 декабря 2026 г.'
                    : i.id === 6 || i.id === 7 || i.id === 8
                      ? 'Ожидаем от поставщика до 28 декабря 2026 г.'
                      : i.id === 9
                        ? 'Срок уточняется после согласования'
                        : null,
              status:
                i.id === 10
                  ? 'unavailable'
                  : i.id === 9
                    ? 'proposed'
                    : i.id === 6 || i.id === 7 || i.id === 8
                      ? 'awaiting'
                      : i.id === 1 || i.id === 3
                        ? 'transit'
                        : 'shipping',
              shipmentId:
                i.id === 1 || i.id === 3
                  ? 'supplier-a'
                  : i.id === 2 || i.id === 4 || i.id === 5
                    ? 'supplier-b'
                    : null,
              buyerDecision: i.id === 10 || i.id === 9 ? null : 'approved',
            }
          : { ...i, shipmentId: null, buyerDecision: null },
      ),
      shipments:
        number === '853933'
          ? [
              {
                id: 'supplier-a',
                supplier: 'ООО «ПолимерТрейд»',
                sender: 'ООО «ПолимерТрейд»',
                origin: 'Москва, склад «Юг»',
                destination: payer.address,
                status: 'transit',
                itemIds: [1, 3],
                tracking: 'PT-853933-1',
                eta: '25 декабря 2026 г.',
              },
              {
                id: 'supplier-b',
                supplier: 'ООО «СантехКомплект»',
                sender: 'ООО «Гектор Снабжение»',
                origin: warehouse,
                destination: payer.address,
                status: 'shipping',
                itemIds: [2, 4, 5],
                tracking: 'GK-853933-2',
                eta: '26 декабря 2026 г.',
              },
            ]
          : [],
      payer,
      comment: '',
      totalCount: items.length,
      processedCount: items.filter((i) => i.status === 'matched').length,
      totalKopecks: items
        .filter((i) => i.id !== 10)
        .reduce((sum, i) => sum + (i.lineTotalKopecks ?? 0), 0),
      paymentStatus: pending ? 'unpaid' : 'paid',
      invoice: { number, filename, url: base + 'materials/' + filename },
      shipment: pending
        ? null
        : {
            ...shipment(payer.address),
            deliveryDate:
              number === '853210'
                ? '8 декабря 2026 г.'
                : number === '853791'
                  ? '25 декабря 2026 г.'
                  : '26 декабря 2026 г.',
            delivered: number === '853210',
          },
    }
  })
}

export function applyAction(order: Order, action: Action, at: string): Order | null {
  if (action?.kind === 'approveItems' || action?.kind === 'declineItem') {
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
