import { useState, type FormEvent } from 'react'
import { Plus, Trash2, ArrowRight, ClipboardList } from 'lucide-react'
import { createOrder } from './api'

const blank = () => ({ key: crypto.randomUUID(), clientName: '', quantity: '1', unit: 'шт.' })
const storageKey = 'hector:draft'
type DraftForm = { lines: ReturnType<typeof blank>[]; comment: string }

export function NewOrder() {
  const [draft, setDraft] = useState<DraftForm>(
    () =>
      JSON.parse(sessionStorage.getItem(storageKey) ?? 'null') ?? { lines: [blank()], comment: '' },
  )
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
                <label>
                  Наименование и характеристики
                  <input
                    required
                    pattern=".*\S.*"
                    maxLength={250}
                    placeholder="Например, труба ПВХ DN110, 3 м"
                    value={line.clientName}
                    onChange={(e) => patch({ clientName: e.target.value })}
                  />
                </label>
                <label>
                  Количество
                  <input
                    required
                    type="number"
                    step="0.001"
                    min="0.001"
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
          <label>
            Комментарий к заявке
            <textarea
              maxLength={1000}
              rows={3}
              placeholder="Укажите желаемые сроки, допустимые аналоги или другие пожелания"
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
