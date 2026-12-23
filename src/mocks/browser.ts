import { setupWorker } from 'msw/browser'
import { http, delay, HttpResponse } from 'msw'
import { apiBase, today, type Action, type Draft } from '../api'
import { suggestions } from './catalog'
import {
  applyAction,
  submittedOrder,
  historyOrders,
  payer,
  validDraft,
  type Submission,
} from './model'

const prefix = 'hector:order:'
const history = historyOrders(import.meta.env.BASE_URL)
function saved() {
  return Object.keys(localStorage)
    .filter((key) => key.startsWith(prefix))
    .map((key) => JSON.parse(localStorage.getItem(key)!) as Submission)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((d) => submittedOrder(d))
}
const actionKey = (id: string) => 'hector:actions:' + id
function actions(id: string): { action: Action; at: string }[] {
  return JSON.parse(localStorage.getItem(actionKey(id)) ?? '[]')
}
const orders = () =>
  [...saved(), ...history].map((o) =>
    actions(o.number).reduce(
      (current, event) => applyAction(current, event.action, event.at) ?? current,
      o,
    ),
  )

const worker = setupWorker(
  http.get(apiBase + '/products', async ({ request }) => {
    await delay(100)
    return HttpResponse.json(
      suggestions(new URL(request.url).searchParams.get('q') ?? '', [...saved(), ...history]),
    )
  }),
  http.post(apiBase + '/orders/:id/actions', async ({ request, params }) => {
    const action = (await request.json()) as Action
    const order = orders().find((o) => o.number === params.id)
    if (!order) return new HttpResponse(null, { status: 404 })
    const at = new Date().toISOString()
    const updated = applyAction(order, action, at)
    if (!updated) return new HttpResponse(null, { status: 409 })
    localStorage.setItem(
      actionKey(order.number),
      JSON.stringify([...actions(order.number), { action, at }]),
    )
    return HttpResponse.json(updated)
  }),
  http.get(apiBase + '/me', async () => {
    await delay(120)
    return HttpResponse.json(payer)
  }),
  http.get(apiBase + '/orders', async () => {
    await delay(180)
    return HttpResponse.json(
      orders().map(({ number, stage, createdAt, totalCount, totalKopecks, items }) => ({
        number,
        stage,
        createdAt,
        totalCount,
        totalKopecks,
        firstItem: items[0].clientName,
        names: items.map((i) => i.clientName),
      })),
    )
  }),
  http.get(apiBase + '/orders/:id', async ({ params }) => {
    await delay(220)
    const order = orders().find((o) => o.number === params.id)
    return order ? HttpResponse.json(order) : new HttpResponse(null, { status: 404 })
  }),
  http.post(apiBase + '/orders', async ({ request }) => {
    const draft = (await request.json()) as Draft
    if (!validDraft(draft) || (draft.delivery.date && draft.delivery.date < today()))
      return new HttpResponse(null, { status: 422 })
    await delay(350)
    const number = String(854000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000000))
    const key = prefix + number
    if (localStorage.getItem(key)) return new HttpResponse(null, { status: 409 })
    const record: Submission = { ...draft, number, createdAt: new Date().toISOString() }
    try {
      localStorage.setItem(key, JSON.stringify(record))
    } catch {
      return new HttpResponse(null, { status: 507 })
    }
    return HttpResponse.json(submittedOrder(record), { status: 201 })
  }),
)
export const startMocks = () =>
  worker.start({
    serviceWorker: { url: import.meta.env.BASE_URL + 'mockServiceWorker.js' },
    onUnhandledRequest: 'bypass',
    quiet: true,
  })
