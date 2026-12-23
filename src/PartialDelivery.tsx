import { useState } from 'react'
import { actOnOrder, type Order } from './api'
export function PartialDelivery({ order, update }: { order: Order; update: (o: Order) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function decide(id: number, text: string) {
    setBusy(true)
    setError('')
    try {
      update(await actOnOrder(order.number, { kind: 'declineItem', itemId: id, text }))
    } catch {
      setError('Не удалось сохранить решение. Повторите попытку.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="activity partial">
      <h2>Поставки по заявке</h2>

      <p className="delivery-intro">
        Отправки сгруппированы по поставщикам. Откройте отправку, чтобы увидеть состав и сведения о
        доставке.
      </p>
      <div className="delivery-list">
        {order.shipments.map((s, index) => (
          <details className="delivery-card" key={s.id}>
            <summary>
              <span className="delivery-number">
                Отправка {index + 1}
                <b>{s.supplier}</b>
              </span>
              <span className="delivery-state">
                <small className="badge">
                  {s.status === 'transit'
                    ? 'В пути'
                    : s.status === 'delivered'
                      ? 'Доставлено'
                      : 'Готовится к отгрузке'}
                </small>
                <span>
                  {s.itemIds.length} поз. · {s.status === 'delivered' ? 'Доставлено' : 'Ожидается'}{' '}
                  {s.eta}
                </span>
              </span>
              <span className="delivery-more">Подробнее ↓</span>
            </summary>
            <div className="delivery-detail">
              <dl>
                <div>
                  <dt>Отправитель</dt>
                  <dd>{s.sender}</dd>
                </div>
                <div>
                  <dt>Откуда</dt>
                  <dd>{s.origin}</dd>
                </div>
                <div>
                  <dt>Куда</dt>
                  <dd>{s.destination}</dd>
                </div>
                <div>
                  <dt>Перевозчик</dt>
                  <dd>{s.carrier}</dd>
                </div>
                <div>
                  <dt>{s.status === 'shipping' ? 'Плановая отгрузка' : 'Отгружено'}</dt>
                  <dd>{s.dispatch}</dd>
                </div>
                <div>
                  <dt>Номер отслеживания</dt>
                  <dd>{s.tracking ?? 'Появится после передачи перевозчику'}</dd>
                </div>
              </dl>
              <h3>Состав отправки</h3>
              <ul>
                {s.itemIds.map((id) => {
                  const item = order.items.find((i) => i.id === id)
                  return (
                    item && (
                      <li key={id}>
                        <span>{item.clientName}</span>
                        <b>
                          {item.quantity} {item.unit}
                        </b>
                      </li>
                    )
                  )
                })}
              </ul>
            </div>
          </details>
        ))}
      </div>
      {order.items.some((i) => i.status === 'awaiting') && <h3>Ожидают поставщика</h3>}
      {order.items
        .filter((i) => i.status === 'awaiting')
        .map((i) => (
          <p key={i.id}>
            {i.clientName} · {i.quantity} {i.unit} · {i.shippingEta ?? 'срок уточняется'}
          </p>
        ))}
      {order.items
        .filter((i) => i.status === 'proposed')
        .map((i) => (
          <div className="bubble" key={i.id}>
            <b>Требует согласования · {i.clientName}</b>
            <p>
              Предложение поставщика: {i.supplierName} · {i.quantity} {i.unit} ·{' '}
              {i.lineTotalKopecks === null
                ? 'цена уточняется'
                : new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' }).format(
                    i.lineTotalKopecks / 100,
                  )}
            </p>
            <button
              className="add"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                setError('')
                try {
                  update(await actOnOrder(order.number, { kind: 'approveItems', itemIds: [i.id] }))
                } catch {
                  setError('Не удалось сохранить решение. Повторите попытку.')
                } finally {
                  setBusy(false)
                }
              }}
            >
              Согласовать позицию
            </button>
          </div>
        ))}
      {order.items
        .filter((i) => i.status === 'unavailable')
        .map((i) => (
          <div className="bubble" key={i.id}>
            <b>Нет предложения · {i.clientName}</b>
            {i.buyerNote ? (
              <p>Ваш выбор: {i.buyerNote}</p>
            ) : (
              <>
                <p>Выберите, как поступить с позицией.</p>
                <div className="decision">
                  <button
                    className="add"
                    disabled={busy}
                    onClick={() => decide(i.id, 'Искать замену')}
                  >
                    Искать замену
                  </button>
                  <button
                    className="add"
                    disabled={busy}
                    onClick={() => decide(i.id, 'Отказаться от позиции')}
                  >
                    Отказаться от позиции
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
