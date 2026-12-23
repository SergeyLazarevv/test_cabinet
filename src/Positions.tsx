import { useState } from 'react'
import { CornerDownRight, Search, Clock3, X } from 'lucide-react'
import type { Item, Shipment } from './api'
import { money } from './Summary'

const filters = {
  all: 'Все',
  matched: 'Подобраны',
  pending: 'В подборе',
  unavailable: 'Нет предложения',
} as const
type Filter = keyof typeof filters

export function Positions({ items, shipments }: { items: Item[]; shipments: Shipment[] }) {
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
            <tr key={item.id}>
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
                            {s.status === 'delivered' ? 'Доставлено' : 'Доставка ожидается'} {s.eta}
                          </small>
                        )
                      })()
                    : item.shippingEta && <small>{item.shippingEta}</small>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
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
