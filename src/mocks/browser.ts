import { setupWorker } from 'msw/browser'
import { http, delay, HttpResponse } from 'msw'
import { apiBase, type Scenario } from '../api'
import { snapshot } from './model'
import data from './order.json'

let scenario: Scenario = 'matching'
export function selectScenario(value: Scenario) {
  scenario = value
}

const worker = setupWorker(
  http.get(apiBase + '/orders/:id', async ({ params }) => {
    const selected = scenario
    await delay(400)
    if (params.id !== data.number) return new HttpResponse(null, { status: 404 })
    if (selected === 'error') {
      if (scenario === 'error') scenario = 'matching'
      return new HttpResponse(null, { status: 503 })
    }
    const order = snapshot(data, selected)
    if (order.invoice)
      order.invoice = {
        ...order.invoice,
        url: import.meta.env.BASE_URL + order.invoice.url.slice(1),
      }
    return HttpResponse.json(order)
  }),
)

export const startMocks = () =>
  worker.start({
    serviceWorker: { url: import.meta.env.BASE_URL + 'mockServiceWorker.js' },
    onUnhandledRequest: 'bypass',
    quiet: true,
  })
