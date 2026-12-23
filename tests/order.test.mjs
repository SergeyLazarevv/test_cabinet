import test from 'node:test'
import assert from 'node:assert/strict'
import source from '../src/mocks/order.json' with { type: 'json' }
import { catalog, suggestions } from '../src/mocks/catalog.ts'
import {
  applyAction,
  submittedOrder,
  validDraft,
  historyOrders,
  matchAfter,
} from '../src/mocks/model.ts'
import { readFileSync } from 'node:fs'
import { orderProgress } from '../src/progress.ts'

test('Progress shows actual partial and repeated stages without inventing completed steps', () => {
  const partial = {
    stage: 'partial',
    events: [
      { stage: 'received' },
      { stage: 'matching' },
      { stage: 'partial' },
      { stage: 'partial' },
    ],
  }
  assert.deepEqual(orderProgress(partial), {
    steps: ['received', 'matching', 'partial', 'delivered'],
    current: 2,
  })
  const complete = {
    stage: 'delivered',
    events: ['received', 'matching', 'approval', 'shipping', 'transit', 'delivered'].map(
      (stage) => ({ stage }),
    ),
  }
  assert.equal(orderProgress(complete).steps.includes('partial'), false)
  const revised = {
    stage: 'matching',
    events: ['received', 'matching', 'approval', 'matching'].map((stage) => ({ stage })),
  }
  assert.deepEqual(orderProgress(revised), {
    steps: [
      'received',
      'matching',
      'approval',
      'matching',
      'approval',
      'shipping',
      'transit',
      'delivered',
    ],
    current: 3,
  })
})

const history = historyOrders('/test_cabinet/')
test('Reference order preserves original amounts and missing price', () => {
  const order = history.find((o) => o.number === source.number)
  for (const [index, item] of order.items.entries()) {
    const { status, shipmentId, buyerDecision, shippingEta, supplierCompany, ...original } = item
    const { status: originalStatus, shippingEta: originalEta, ...expected } = source.items[index]
    assert.deepEqual(original, expected)
  }
  assert.equal(order.totalKopecks, 13178600)
  assert.equal(order.processedCount, 9)
  assert.equal(order.totalCount, 10)
  assert.equal(order.paymentStatus, 'none')
  assert.equal(order.invoice, null)
  assert.equal(order.items.at(-1).unitPriceKopecks, null)
  assert.equal(order.shipments.length, 2)
})
test('Partial decisions preserve other shipments and the invoice', () => {
  const order = history.find((o) => o.number === '853933')
  const approved = applyAction(
    order,
    { kind: 'approveItems', itemIds: [9] },
    new Date().toISOString(),
  )
  assert.equal(approved.items.find((i) => i.id === 9).status, 'awaiting')
  assert.deepEqual(approved.shipments, order.shipments)
  assert.equal(approved.invoice, null)
  const decision = applyAction(
    approved,
    { kind: 'declineItem', itemId: 10, text: 'Искать замену' },
    new Date().toISOString(),
  )
  assert.equal(decision.items.find((i) => i.id === 10).buyerNote, 'Искать замену')
  assert.equal(decision.items.find((i) => i.id === 1).status, 'transit')
})
test('Every historical order has its own invoice and consistent totals', () => {
  for (const o of history) {
    assert.equal(
      o.totalKopecks,
      o.items.reduce((sum, i) => sum + i.unitPriceKopecks * i.quantity, 0),
    )
    if (o.stage !== 'delivered') {
      assert.equal(o.invoice, null)
      assert.equal(o.paymentStatus, 'none')
    } else
      assert.equal(
        readFileSync('public/materials/' + o.invoice.filename)
          .subarray(0, 5)
          .toString(),
        '%PDF-',
      )
    for (const s of o.shipments)
      for (const id of s.itemIds) {
        const item = o.items.find((i) => i.id === id)
        assert.equal(item.status, s.status)
        assert.equal(item.supplierCompany, s.supplier)
      }
  }
})
const submission = {
  number: '123456',
  createdAt: new Date(0).toISOString(),
  items: [{ clientName: 'Кабель', quantity: 2, unit: 'м' }],
  comment: 'Белый',
  delivery: { method: 'delivery', address: 'Москва', date: '2027-01-02' },
}
test('Submission is accepted then enters matching without invented prices', () => {
  const order = submittedOrder(submission, 0)
  assert.equal(order.stage, 'received')
  assert.equal(order.invoice, null)
  assert.equal(order.totalKopecks, null)
  assert.equal(order.items[0].quantity, 2)
  assert.equal(submittedOrder(submission, matchAfter).stage, 'matching')
})
test('Reject empty drafts, whitespace and invalid quantities', () => {
  assert.ok(validDraft(submission))
  for (const items of [
    [],
    [{ ...submission.items[0], clientName: ' ' }],
    [{ ...submission.items[0], quantity: -1 }],
    [{ ...submission.items[0], quantity: 0 }],
    [{ clientName: 'Труба DN110', quantity: 1.001, unit: 'шт.' }],
  ]) {
    assert.ok(!validDraft({ ...submission, items }))
  }
})
test('Catalog suggestions use previous lines, equivalent diameters, SKU and unit', () => {
  assert.equal(catalog.length, 83)
  assert.equal(suggestions('труба DN110', history)[0].sku, 'GK-001')
  assert.equal(suggestions('GK-002', history)[0].recent, true)
  assert.equal(suggestions('кабель', history)[0].unit, 'м')
  assert.equal(suggestions('неизвестный материал', history).length, 0)
})
test('Approval and revision are independent from payment and leave the seed unchanged', () => {
  const o = history.find((o) => o.stage === 'approval')
  const at = new Date().toISOString()
  const accepted = applyAction(o, { kind: 'approve' }, at)
  assert.equal(accepted.stage, 'shipping')
  assert.equal(accepted.paymentStatus, 'none')
  assert.equal(accepted.invoice, null)
  assert.equal(applyAction(accepted, { kind: 'approve' }, at), null)
  const revised = applyAction(o, { kind: 'revise', text: 'Заменить муфту' }, at)
  assert.equal(revised.stage, 'matching')
  assert.equal(revised.invoice, null)
  assert.equal(revised.events.at(-1).at, at)
  assert.equal(revised.messages[0].text, 'Заменить муфту')
  assert.equal(o.stage, 'approval')
  assert.equal(o.messages.length, 0)
})
test('Validate delivery fields and keep earlier local submissions readable', () => {
  assert.equal(
    validDraft({ ...submission, delivery: { ...submission.delivery, date: '2027-02-31' } }),
    false,
  )
  assert.ok(!validDraft({ ...submission, delivery: { ...submission.delivery, address: ' ' } }))
  const old = submittedOrder({ ...submission, delivery: undefined }, matchAfter)
  assert.equal(old.events.length, 2)
  assert.equal(old.delivery.address, source.payer.address)
  assert.equal(submittedOrder(submission, 0).delivery.date, '2027-01-02')
})
