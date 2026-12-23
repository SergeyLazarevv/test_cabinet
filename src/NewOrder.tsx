import { useState, type FormEvent } from 'react'
import { Plus, Trash2, ArrowRight, ClipboardList } from 'lucide-react'
import { ProductInput } from './ProductInput'
import { createOrder, today, type Order } from './api'

const blank = () => ({ key: crypto.randomUUID(), clientName: '', quantity: '1', unit: 'шт.' })
const storageKey = 'hector:draft'
type DraftForm = {
  lines: ReturnType<typeof blank>[]
  comment: string
  method: 'delivery' | 'pickup'
  address: string
  date: string
}

export function repeatOrder(order: Order) {
  if (
    sessionStorage.getItem(storageKey) &&
    !window.confirm('Заменить текущий черновик товарами из этой заявки?')
  )
    return
  const lines = order.items.map((i) => ({
    ...blank(),
    clientName: i.clientName,
    unit: i.unit,
    quantity: String(i.quantity),
  }))
  sessionStorage.setItem(storageKey, JSON.stringify({ lines, comment: '' }))
  location.hash = '/'
}

export function NewOrder({ address }: { address: string }) {
  const [draft, setDraft] = useState<DraftForm>(() => ({
    lines: [blank()],
    comment: '',
    method: 'delivery',
    address,
    date: '',
    ...JSON.parse(sessionStorage.getItem(storageKey) ?? '{}'),
  }))
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const { lines, comment } = draft
  function update(change: Partial<DraftForm>) {
    const next = { ...draft, ...change }
    setDraft(next)
    sessionStorage.setItem(storageKey, JSON.stringify(next))
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setFailed(false)
    try {
      const result = await createOrder({
        items: lines.map(({ clientName, quantity, unit }) => ({
          clientName: clientName.trim(),
          quantity: Number(quantity),
          unit,
        })),
        comment: comment.trim(),
        delivery: {
          method: draft.method,
          address: draft.method === 'pickup' ? 'Подольск, склад «Южный»' : draft.address.trim(),
          date: draft.date,
        },
      })
      sessionStorage.removeItem(storageKey)
      location.hash = '/orders/' + result.number
    } catch {
      setPending(false)
      setFailed(true)
    }
  }
  return (
    <form onSubmit={submit}>
      <fieldset disabled={pending}>
        <section className="compose">
          <h2>
            <ClipboardList size={22} />
            Список товаров
          </h2>
          {lines.map((line, index) => {
            const patch = (change: Partial<typeof line>) =>
              update({ lines: lines.map((l) => (l === line ? { ...l, ...change } : l)) })
            return (
              <div key={line.key} className="entry">
                <ProductInput value={line.clientName} change={patch} />
                <label>
                  Количество
                  <input
                    required
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="1"
                    max="10000000"
                    value={line.quantity}
                    onChange={(e) => patch({ quantity: e.target.value })}
                  />
                </label>
                <label>
                  Ед. изм.
                  <select value={line.unit} onChange={(e) => patch({ unit: e.target.value })}>
                    {[
                      'шт.',
                      'м',
                      'м²',
                      'м³',
                      'кг',
                      'т',
                      'л',
                      'упак.',
                      'компл.',
                      'пара',
                      'рулон',
                    ].map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  disabled={lines.length === 1}
                  aria-label={'Удалить позицию ' + (index + 1)}
                  onClick={() => update({ lines: lines.filter((l) => l !== line) })}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            )
          })}
          <button
            type="button"
            className="add"
            disabled={lines.length >= 100}
            onClick={() => update({ lines: [...lines, blank()] })}
          >
            <Plus size={18} />
            Добавить позицию
          </button>
          <div className="deliveryFields">
            <label>
              Способ получения
              <select
                value={draft.method}
                onChange={(e) => update({ method: e.target.value as DraftForm['method'] })}
              >
                <option value="delivery">Доставка</option>
                <option value="pickup">Самовывоз</option>
              </select>
            </label>
            <label>
              Желаемая дата
              <input
                type="date"
                min={today()}
                value={draft.date}
                onChange={(e) => update({ date: e.target.value })}
              />
            </label>
          </div>
          {draft.method === 'delivery' ? (
            <label className="destination">
              Адрес доставки
              <input
                required
                pattern=".*\S.*"
                maxLength={250}
                value={draft.address}
                placeholder="Город, улица, дом"
                onChange={(e) => update({ address: e.target.value })}
              />
            </label>
          ) : (
            <p className="destination">Самовывоз · Подольск, склад «Южный»</p>
          )}
          <label>
            Комментарий к заявке
            <textarea
              maxLength={1000}
              rows={3}
              placeholder="Допустимые аналоги или другие пожелания"
              value={comment}
              onChange={(e) => update({ comment: e.target.value })}
            />
          </label>
          {failed && (
            <p role="alert">Заявка не сохранена. Проверьте данные и повторите отправку.</p>
          )}
          <div className="submit">
            <p>Позиций в заявке · {lines.length}</p>
            <button className="primary">
              {pending ? 'Отправляем…' : 'Отправить заявку'}
              <ArrowRight size={18} />
            </button>
          </div>
        </section>
      </fieldset>
    </form>
  )
}
