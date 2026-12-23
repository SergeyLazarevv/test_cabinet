import { Fragment, useState } from 'react'
import { CornerDownRight, Search, Clock3, X } from 'lucide-react'
import { actOnOrder, type Order, type Action } from './api'
import { money } from './Summary'

const filters = {
  all: 'Все',
  matched: 'Подобраны',
  pending: 'В подборе',
  unavailable: 'Нет предложения',
} as const
type Filter = keyof typeof filters

export function Positions({ order, update }: { order: Order; update: (o: Order) => void }) {
  const { items, shipments } = order
  const [expanded, setExpanded] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function decide(action: Action) {
    setBusy(true)
    setError('')
    try {
      update(await actOnOrder(order.number, action))
    } catch {
      setError('Не удалось сохранить решение. Повторите попытку.')
    } finally {
      setBusy(false)
    }
  }
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const byStatus = (key: Filter) =>
    items.filter((i) => key === 'all' || (key === 'matched' ? !!i.supplierName : i.status === key))
  const rows = byStatus(filter).filter((i) =>
    [i.clientName, i.supplierName, i.supplierSku, i.supplierCompany]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  return (
    <section className="positions">
      <div className="toolbar">
        <h2>Состав заявки</h2>
        <label className="search">
          <Search size={18} />
          <input
            aria-label="Поиск по товарам"
            placeholder="Поиск по товарам"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button aria-label="Очистить" onClick={() => setQuery('')}>
              <X size={16} />
            </button>
          )}
        </label>
        <div className="filters">
          {(Object.keys(filters) as Filter[]).map((key) => {
            const count = byStatus(key).length
            return (
              count > 0 && (
                <button key={key} aria-pressed={key === filter} onClick={() => setFilter(key)}>
                  {filters[key]} <span>{count}</span>
                </button>
              )
            )
          })}
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>№</th>
            <th>Запрос и предложение поставщика</th>
            <th>Количество</th>
            <th>Цена за ед.</th>
            <th>Сумма</th>
            <th>Статус и сроки</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <Fragment key={item.id}>
              <tr>
                <td>{item.id}</td>
                <td>
                  <b>{item.clientName}</b>
                  {item.supplierName ? (
                    <div className="supplier">
                      <CornerDownRight size={16} />
                      {item.supplierName}
                    </div>
                  ) : (
                    <small className="waiting">
                      <Clock3 size={14} />
                      {item.status === 'pending' ? 'Ожидает подбора' : 'Нет предложения'}
                    </small>
                  )}
                  {item.supplierCompany && (
                    <small className="waiting">Поставщик · {item.supplierCompany}</small>
                  )}
                </td>
                <td data-label="Количество">
                  {item.quantity} {item.unit}
                </td>
                <td data-label="Цена за ед.">{money(item.unitPriceKopecks)}</td>
                <td data-label="Сумма">
                  <b>{money(item.lineTotalKopecks)}</b>
                </td>
                <td data-label="Статус">
                  <div>
                    <b>
                      {
                        {
                          matched: 'Подобран',
                          pending: 'В подборе',
                          proposed: 'На согласовании',
                          approved: 'Согласован',
                          awaiting: 'Ожидаем поставщика',
                          unavailable: 'Нет предложения',
                          shipping: 'Готовится к отгрузке',
                          transit: 'В пути',
                          delivered: 'Доставлен',
                        }[item.status]
                      }
                    </b>
                    {item.shipmentId && shipments.find((s) => s.id === item.shipmentId)
                      ? (() => {
                          const s = shipments.find((s) => s.id === item.shipmentId)!
                          return (
                            <small>
                              {s.status === 'delivered' ? 'Доставлено' : 'Доставка ожидается'}{' '}
                              {s.eta}
                            </small>
                          )
                        })()
                      : item.shippingEta && <small>{item.shippingEta}</small>}
                    {(item.shipmentId ||
                      (order.stage === 'partial' &&
                        (item.status === 'proposed' || item.status === 'unavailable'))) && (
                      <button
                        className="position-toggle"
                        aria-expanded={expanded.includes(item.id)}
                        aria-controls={'item-details-' + item.id}
                        onClick={() =>
                          setExpanded((current) =>
                            current.includes(item.id)
                              ? current.filter((id) => id !== item.id)
                              : [...current, item.id],
                          )
                        }
                      >
                        {expanded.includes(item.id) ? 'Свернуть' : 'Подробнее'}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
              {expanded.includes(item.id) && (
                <tr className="position-detail-row">
                  <td colSpan={6}>
                    <div id={'item-details-' + item.id} className="position-details">
                      {(() => {
                        const s = shipments.find((s) => s.id === item.shipmentId)
                        return (
                          s && (
                            <div className="position-detail-content">
                              <dl>
                                <div>
                                  <dt>Поставщик</dt>
                                  <dd>{s.supplier}</dd>
                                </div>
                                <div>
                                  <dt>Отправитель</dt>
                                  <dd>{s.sender}</dd>
                                </div>
                                <div>
                                  <dt>Склад отправления</dt>
                                  <dd>{s.origin}</dd>
                                </div>
                                <div>
                                  <dt>Адрес доставки</dt>
                                  <dd>{s.destination}</dd>
                                </div>
                                <div>
                                  <dt>Перевозчик</dt>
                                  <dd>{s.carrier}</dd>
                                </div>
                                <div>
                                  <dt>
                                    {s.status === 'shipping' ? 'Плановая отгрузка' : 'Отгружено'}
                                  </dt>
                                  <dd>{s.dispatch}</dd>
                                </div>
                                <div>
                                  <dt>Номер отслеживания</dt>
                                  <dd>{s.tracking ?? 'Появится после передачи перевозчику'}</dd>
                                </div>
                              </dl>
                              <p>
                                В этой отправке {s.itemIds.length} поз. ·{' '}
                                {s.itemIds
                                  .map((id) => items.find((i) => i.id === id)?.clientName)
                                  .filter(Boolean)
                                  .join(', ')}
                              </p>
                            </div>
                          )
                        )
                      })()}
                      {order.stage === 'partial' && item.status === 'proposed' && (
                        <button
                          className="add"
                          disabled={busy}
                          onClick={() => decide({ kind: 'approveItems', itemIds: [item.id] })}
                        >
                          Согласовать позицию
                        </button>
                      )}
                      {order.stage === 'partial' &&
                        item.status === 'unavailable' &&
                        (item.buyerNote ? (
                          <p>Ваш выбор: {item.buyerNote}</p>
                        ) : (
                          <div className="decision">
                            <button
                              className="add"
                              disabled={busy}
                              onClick={() =>
                                decide({
                                  kind: 'declineItem',
                                  itemId: item.id,
                                  text: 'Искать замену',
                                })
                              }
                            >
                              Искать замену
                            </button>
                            <button
                              className="add"
                              disabled={busy}
                              onClick={() =>
                                decide({
                                  kind: 'declineItem',
                                  itemId: item.id,
                                  text: 'Отказаться от позиции',
                                })
                              }
                            >
                              Отказаться от позиции
                            </button>
                          </div>
                        ))}
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
      {error && <p role="alert">{error}</p>}
      {!rows.length && (
        <div className="feedback" role="status">
          Ничего не найдено
          <button
            onClick={() => {
              setFilter('all')
              setQuery('')
            }}
          >
            Сбросить фильтры
          </button>
        </div>
      )}
    </section>
  )
}
