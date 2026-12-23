import type { Order, Stage } from './api'

const standard: Stage[] = ['received', 'matching', 'approval', 'shipping', 'transit', 'delivered']

export function orderProgress(order: Pick<Order, 'events' | 'stage'>) {
  const history: Stage[] = []
  for (const event of order.events) {
    if (history.at(-1) !== event.stage) history.push(event.stage)
  }
  if (history.at(-1) !== order.stage) history.push(order.stage)
  const current = history.length - 1
  const next =
    order.stage === 'partial'
      ? ['delivered' as Stage]
      : order.stage === 'payment'
        ? standard.slice(3)
        : standard.slice(Math.max(0, standard.indexOf(order.stage) + 1))
  return {
    current,
    steps: [...history, ...next],
  }
}
