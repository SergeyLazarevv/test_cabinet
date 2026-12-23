import test from 'node:test'
import assert from 'node:assert/strict'
import source from '../src/mocks/order.json' with { type: 'json' }
import { snapshot } from '../src/mocks/model.ts'

test('Original request and invoice match all priced lines', () => {
  const order = snapshot(source, 'matching')
  assert.deepEqual(order.items, source.items)
  assert.equal(order.totalKopecks, 13178600)
  assert.equal(order.processedCount, 9)
  assert.equal(order.totalCount, 10)
  assert.equal(order.paymentStatus, source.paymentStatus)
  for (const line of order.items) {
    assert.equal(
      line.lineTotalKopecks,
      line.unitPriceKopecks === null ? null : line.unitPriceKopecks * line.quantity,
    )
  }
})
test('Received request has no invoice, prices or offers', () => {
  const order = snapshot(source, 'received')
  assert.equal(order.invoice, null)
  assert.equal(order.totalKopecks, null)
  assert.ok(
    order.items.every(
      (i) => i.status === 'pending' && i.unitPriceKopecks === null && !i.supplierName,
    ),
  )
})
test('Later scenarios preserve the invoice amount and separate payment', () => {
  for (const stage of ['ready', 'confirmed']) {
    const order = snapshot(source, stage)
    assert.equal(order.items.at(-1).status, 'unavailable')
    assert.equal(order.totalKopecks, source.totalKopecks)
    assert.equal(order.paymentStatus, stage === 'ready' ? 'unpaid' : 'paid')
  }
  assert.equal(source.items.at(-1).status, 'pending')
})
