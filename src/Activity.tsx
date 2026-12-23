import { useState } from 'react'
import { History, MessagesSquare, Check } from 'lucide-react'
import { actOnOrder, type Action, type Order } from './api'
import { stages, money } from './Summary'

const stamp = (at: string) =>
  new Date(at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })
export function Activity({ order: o, update }: { order: Order; update: (value: Order) => void }) {
  const [mode, setMode] = useState<'approve' | 'revise' | null>(null)
  const [reason, setReason] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  async function send(action: Action) {
    setBusy(true)
    try {
      const result = await actOnOrder(o.number, action)
      update(result)
      if (action.kind === 'message') setText('')
      else {
        setMode(null)
        setReason('')
      }
      setNotice(
        action.kind === 'message'
          ? 'Сообщение отправлено'
          : action.kind === 'approve'
            ? 'Предложение согласовано'
            : 'Заявка возвращена на подбор',
      )
    } catch {
      setNotice('Не удалось сохранить изменения. Обновите заявку и повторите попытку.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="activity">
      {o.stage === 'approval' && (
        <fieldset disabled={busy} className="decision">
          {!mode ? (
            <>
              <button className="primary" onClick={() => setMode('approve')}>
                <Check size={18} />
                Согласовать
              </button>
              <button className="add" onClick={() => setMode('revise')}>
                Запросить изменения
              </button>
            </>
          ) : (
            <>
              {mode === 'approve' ? (
                <b>Подтвердить состав на {money(o.totalKopecks)}? Оплата не спишется.</b>
              ) : (
                <textarea
                  aria-label="Что изменить"
                  maxLength={1000}
                  placeholder="Какие позиции или условия изменить?"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              )}
              <button
                className="primary"
                disabled={mode === 'revise' && !reason.trim()}
                onClick={() =>
                  send(mode === 'approve' ? { kind: mode } : { kind: mode, text: reason.trim() })
                }
              >
                {mode === 'approve' ? 'Подтвердить' : 'Отправить на подбор'}
              </button>
              <button onClick={() => setMode(null)}>Отмена</button>
            </>
          )}
        </fieldset>
      )}
      {notice && <p role="status">{notice}</p>}
      <details>
        <summary>
          <History size={17} />
          История статусов
        </summary>
        {[...o.events].reverse().map((event, i) => (
          <div className="event" key={i}>
            <time>{stamp(event.at)}</time>
            <div>
              <b>{stages.find((s) => s.key === event.stage)?.label}</b>
              {event.note && <p>{event.note}</p>}
            </div>
          </div>
        ))}
      </details>
      <details>
        <summary>
          <MessagesSquare size={17} />
          Чат с менеджером{o.messages.length ? ' · ' + o.messages.length : ''}
        </summary>
        <p>
          {o.manager.name} · {o.manager.email}
        </p>
        {o.messages.map((m, i) => (
          <div className="bubble" key={i}>
            <b>{m.author === 'buyer' ? 'Вы' : o.manager.name}</b> · {stamp(m.at)}
            <p>{m.text}</p>
          </div>
        ))}
        <form
          className="decision"
          onSubmit={(e) => {
            e.preventDefault()
            if (!busy && text.trim()) send({ kind: 'message', text: text.trim() })
          }}
        >
          <textarea
            aria-label="Сообщение менеджеру"
            maxLength={1000}
            placeholder="Задайте вопрос о заявке"
            value={text}
            disabled={busy}
            onChange={(e) => setText(e.target.value)}
          />
          <button className="primary" disabled={busy || !text.trim()}>
            Отправить
          </button>
        </form>
      </details>
    </section>
  )
}
