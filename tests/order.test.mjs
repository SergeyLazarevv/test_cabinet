import test from 'node:test'
import assert from 'node:assert/strict'
import source from '../src/mocks/order.json' with { type: 'json' }
import { submittedOrder, validDraft, historyOrders, matchAfter } from '../src/mocks/model.ts'
import { readFileSync } from 'node:fs'

const history = historyOrders('/test_cabinet/')
test('Reference order preserves original amounts and missing price', () => {
  const order = history.find((o) => o.number === source.number)
  assert.deepEqual(order.items, source.items)
  assert.equal(order.totalKopecks, 13178600)
  assert.equal(order.processedCount, 9)
  assert.equal(order.totalCount, 10)
  assert.equal(order.paymentStatus, 'unpaid')
  assert.equal(order.items.at(-1).unitPriceKopecks, null)
  assert.equal(order.shipment, null)
})
test('Every historical order has its own invoice and consistent totals', () => {
  for (const o of history) {
    assert.equal(
      o.totalKopecks,
      o.items.reduce((sum, i) => sum + i.unitPriceKopecks * i.quantity, 0),
    )
    assert.equal(
      readFileSync('public/materials/' + o.invoice.filename)
        .subarray(0, 5)
        .toString(),
      '%PDF-',
    )
    assert.equal(Boolean(o.shipment), o.stage !== 'matching')
  }
})
const submission = {
  number: '123456',
  createdAt: new Date(0).toISOString(),
  items: [{ clientName: 'Кабель', quantity: 1.5, unit: 'м' }],
  comment: 'Белый',
}
test('Submission is accepted then enters matching without invented prices', () => {
  const order = submittedOrder(submission, 0)
  assert.equal(order.stage, 'received')
  assert.equal(order.invoice, null)
  assert.equal(order.totalKopecks, null)
  assert.equal(order.items[0].quantity, 1.5)
  assert.equal(submittedOrder(submission, matchAfter).stage, 'matching')
})
test('Reject empty drafts, whitespace and negative quantities', () => {
  assert.ok(validDraft(submission))
  for (const items of [
    [],
    [{ ...submission.items[0], clientName: ' ' }],
    [{ ...submission.items[0], quantity: -1 }],
  ]) {
    assert.ok(!validDraft({ ...submission, items }))
  }
})
