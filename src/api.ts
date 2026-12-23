export interface Item {
  id: number
  clientName: string
  supplierName: string | null
  supplierSku: string | null
  quantity: number
  unit: string
  unitPriceKopecks: number | null
  lineTotalKopecks: number | null
  shippingEta: string | null
  status:
    | 'matched'
    | 'pending'
    | 'proposed'
    | 'approved'
    | 'awaiting'
    | 'unavailable'
    | 'shipping'
    | 'transit'
    | 'delivered'
  shipmentId: string | null
  buyerDecision: 'pending' | 'approved' | 'declined' | null
  buyerNote?: string
}
export interface Shipment {
  id: string
  supplier: string
  sender: string
  origin: string
  destination: string
  status: 'awaiting' | 'shipping' | 'transit' | 'delivered'
  itemIds: number[]
  tracking: string
  eta: string
}
export interface Order {
  number: string
  stage: Stage
  createdAt: string
  comment: string
  delivery: Delivery
  events: OrderEvent[]
  messages: Message[]
  manager: { name: string; email: string }
  shipments: Shipment[]
  shipment: {
    sender: string
    origin: string
    destination: string
    deliveryDate?: string
    delivered?: boolean
  } | null
  paymentStatus: 'unpaid' | 'paid' | 'none'
  payer: { name: string; inn: string; kpp: string; email: string; address: string }
  invoice: { number: string; filename: string; url: string } | null
  items: Item[]
  totalKopecks: number | null
  processedCount: number
  totalCount: number
}

export const apiBase = import.meta.env.VITE_API_URL || import.meta.env.BASE_URL + 'api'

export type Stage = 'received' | 'matching' | 'approval' | 'shipping' | 'transit' | 'delivered'
export type OrderEvent = { stage: Stage; at: string; note?: string }
export type Action =
  | { kind: 'approve' }
  | { kind: 'revise'; text: string }
  | { kind: 'approveItems'; itemIds: number[] }
  | { kind: 'declineItem'; itemId: number; text: string }
  | { kind: 'message'; text: string }
export type Listing = Pick<
  Order,
  'number' | 'createdAt' | 'totalCount' | 'stage' | 'totalKopecks'
> & { firstItem: string; names: string[] }
export type RequestLine = Pick<Item, 'clientName' | 'quantity' | 'unit'>
export type Draft = { items: RequestLine[]; comment: string; delivery: Delivery }
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(apiBase + path, init)
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return response.json()
}
export const getOrder = (id: string, signal: AbortSignal) =>
  request<Order>('/orders/' + encodeURIComponent(id), { signal })
export const getProfile = (signal: AbortSignal) => request<Order['payer']>('/me', { signal })
export const getOrders = (signal: AbortSignal) => request<Listing[]>('/orders', { signal })
export const createOrder = (draft: Draft) =>
  request<Order>('/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(draft),
  })
export type Delivery = { method: 'delivery' | 'pickup'; address: string; date: string }
export type Message = { at: string; text: string; author: 'buyer' | 'manager' }
export type Suggestion = { name: string; unit: string; sku?: string; recent: boolean }
export const suggest = (q: string, signal: AbortSignal) =>
  request<Suggestion[]>('/products?q=' + encodeURIComponent(q), { signal })
export const actOnOrder = (number: string, action: Action) =>
  request<Order>('/orders/' + encodeURIComponent(number) + '/actions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(action),
  })
export function today() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
