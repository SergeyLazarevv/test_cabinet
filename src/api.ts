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
  status: 'matched' | 'pending' | 'unavailable'
}
export interface Order {
  number: string
  stage: Stage
  createdAt: string
  comment: string
  shipment: { sender: string; origin: string; destination: string } | null
  paymentStatus: 'unpaid' | 'paid' | 'none'
  payer: { name: string; inn: string; kpp: string; email: string; address: string }
  invoice: { number: string; filename: string; url: string } | null
  items: Item[]
  totalKopecks: number | null
  processedCount: number
  totalCount: number
}

export const apiBase = import.meta.env.VITE_API_URL || import.meta.env.BASE_URL + 'api'

export type Stage = 'received' | 'matching' | 'shipping' | 'transit' | 'delivered'
export type RequestLine = Pick<Item, 'clientName' | 'quantity' | 'unit'>
export type Draft = { items: RequestLine[]; comment: string }
export type Listing = Pick<
  Order,
  'number' | 'createdAt' | 'totalCount' | 'stage' | 'totalKopecks'
> & { firstItem: string }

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
