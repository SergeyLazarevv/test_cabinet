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

      {order.shipments.map((s) => (
        <article className="bubble" key={s.id}>
          <b>
            {s.status === 'transit'
              ? 'В пути'
              : s.status === 'delivered'
                ? 'Доставлено'
                : 'Подготовка к отгрузке'}{' '}
            · {s.supplier}
          </b>
          <p>
            Отправитель {s.sender} · {s.origin} → {s.destination}
          </p>
          <p>
            {s.status === 'delivered' ? 'Доставлено' : 'Ожидаемая доставка'} {s.eta} ·{' '}
            {s.status === 'shipping' ? 'Плановая отгрузка' : 'Отгружено'} {s.dispatch}
          </p>
          <p>
            Перевозчик {s.carrier}
            {s.tracking && <> · Номер отслеживания {s.tracking}</>}
          </p>
          <p>
            {s.itemIds
              .map((id) => order.items.find((i) => i.id === id)?.clientName)
              .filter(Boolean)
              .join(', ')}
          </p>
        </article>
      ))}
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
