import { Check, Download, Clock3 } from 'lucide-react'
import type { Order } from './api'

export const stages = [
  {
    key: 'received',
    label: 'Принята',
    title: 'Заявка принята',
    text: 'Проверяем список товаров. Затем подберём предложения поставщиков. От вас пока ничего не требуется.',
  },
  {
    key: 'matching',
    label: 'Подбор',
    title: 'Подбираем товары',
    text: 'Уточняем цену и срок отгрузки оставшейся позиции. От вас пока ничего не требуется.',
  },
  {
    key: 'ready',
    label: 'Предложение',
    title: 'Предложение готово',
    text: 'Последнюю позицию найти не удалось. Проверьте состав и скачайте счёт на доступные товары.',
  },
  {
    key: 'confirmed',
    label: 'Подтверждена',
    title: 'Заявка подтверждена',
    text: 'Получили оплату за подобранные товары. Готовим их к отгрузке. От вас ничего не требуется.',
  },
] as const
const currency = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
})
export const money = (value: number | null) => (value === null ? '—' : currency.format(value / 100))

export function Summary({ order: o }: { order: Order }) {
  const current = stages.findIndex((s) => s.key === o.stage)
  const stage = stages[current]
  return (
    <div className="overview">
      <section className="progress">
        <div className="hero">
          <img src={import.meta.env.BASE_URL + 'cargo.svg'} alt="" />
          <div className="eyebrow">
            <i />
            Этап {current + 1} из {stages.length}
          </div>
          <h2>{stage.title}</h2>
          <p>{stage.text}</p>
        </div>
        <ol aria-label="Обработка заявки">
          {stages.map(({ key, label }, index) => (
            <li
              key={key}
              aria-current={current === index ? 'step' : undefined}
              className={index < current ? 'done' : index === current ? 'active' : ''}
            >
              <span>{index < current ? <Check size={16} strokeWidth={3} /> : index + 1}</span>
              {label}
            </li>
          ))}
        </ol>
      </section>
      <section className="bill">
        <div className="flex justify-between items-center gap-2">
          <b>{o.stage === 'matching' ? 'Предварительный итог' : 'Итого'}</b>
          {o.paymentStatus !== 'none' && (
            <small className={o.paymentStatus === 'paid' ? 'paid' : 'waiting'}>
              {o.paymentStatus === 'paid' ? (
                <>
                  <Check size={14} />
                  Оплачено
                </>
              ) : (
                <>
                  <Clock3 size={14} />
                  Не оплачено
                </>
              )}
            </small>
          )}
        </div>
        <strong>{o.totalKopecks === null ? 'Уточняем цены' : money(o.totalKopecks)}</strong>
        <p>
          {o.processedCount} из {o.totalCount} позиций подобрано
          {o.stage === 'matching' && '. После подбора последней сумма может измениться.'}
        </p>
        {o.invoice ? (
          <>
            <a className="primary" href={o.invoice.url} download={o.invoice.filename}>
              <Download size={18} />
              Скачать счёт <span>PDF</span>
            </a>
            <div className="note">Учебный счёт · Не для оплаты</div>
          </>
        ) : (
          <p className="mt-auto">Счёт появится после подбора товаров.</p>
        )}
      </section>
    </div>
  )
}
