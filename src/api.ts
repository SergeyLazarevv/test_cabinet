export type Stage = 'received' | 'matching' | 'ready' | 'confirmed'
export type Scenario = Stage | 'error'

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
  paymentStatus: 'unpaid' | 'paid' | 'none'
  payer: { name: string; inn: string; kpp: string; email: string; address: string }
  invoice: { number: string; filename: string; url: string } | null
  items: Item[]
  totalKopecks: number | null
  processedCount: number
  totalCount: number
}

export const apiBase = import.meta.env.VITE_API_URL || import.meta.env.BASE_URL + 'api'

export async function getOrder(id: string, signal: AbortSignal): Promise<Order> {
  const response = await fetch(apiBase + '/orders/' + encodeURIComponent(id), { signal })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return response.json()
}
