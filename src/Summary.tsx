import { Check, Download, Clock3 } from 'lucide-react'
import type { Order } from './api'

export const stages = [
  {
    key: 'partial',
    label: 'Частичная поставка',
    title: 'Частичная поставка',
    text: 'Позиции заявки находятся на разных этапах.',
  },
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
    key: 'approval',
    label: 'Согласование',
    title: 'Проверьте предложение',
    text: 'Сверьте товары, цены и сроки. Подтвердите предложение или напишите, что нужно изменить.',
  },
  {
    key: 'payment',
    label: 'Ожидает оплаты',
    title: 'Ожидаем оплату',
    text: 'Предложение согласовано. Отгрузка начнётся после оплаты.',
  },
  {
    key: 'shipping',
    label: 'Отгрузка',
    title: 'Готовим к отгрузке',
    text: 'Комплектуем товары на складе. Следующий этап — передача перевозчику.',
  },
  {
    key: 'transit',
    label: 'В пути',
    title: 'Заказ в пути',
    text: 'Перевозчик забрал товары со склада. Подготовьтесь к приёмке по указанному адресу.',
  },
  {
    key: 'delivered',
    label: 'Доставлено',
    title: 'Заказ доставлен',
    text: 'Доставка завершена. Состав заказа и счёт доступны на этой странице.',
  },
] as const
const currency = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
})
export const money = (value: number | null) => (value === null ? '—' : currency.format(value / 100))

export function Summary({ order: o }: { order: Order }) {
  const progressStages = stages.filter((s) => s.key !== 'partial' && s.key !== 'payment')
  const current = progressStages.findIndex(
    (s) => s.key === (o.stage === 'payment' ? 'approval' : o.stage),
  )
  const stage = stages.find((s) => s.key === o.stage)!
  return (
    <div className="overview">
      <section className="progress">
        <div className="hero">
          <img src={import.meta.env.BASE_URL + 'cargo.svg'} alt="" />
          <div className="eyebrow">
            <i />
            {o.stage === 'partial'
              ? 'Статус заявки'
              : `Статус заявки · этап ${current + 1} из ${progressStages.length}`}
          </div>
          <h2>{o.stage === 'partial' ? 'Частичная поставка' : stage.title}</h2>
          <p>
            {o.stage === 'partial'
              ? 'Товары поставляются частями. Состав и состояние каждой отправки указаны ниже.'
              : o.stage === 'matching' && !o.processedCount
                ? 'Ищем предложения поставщиков. Цены и сроки появятся после подбора. От вас пока ничего не требуется.'
                : stage.text}
          </p>
        </div>
        {o.stage !== 'partial' && (
          <ol aria-label="Обработка заявки">
            {progressStages.map(({ key, label }, index) => (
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
        )}
      </section>
      <section className="bill">
        <div className="flex justify-between items-center gap-2">
          <b>
            {o.stage === 'matching' || o.stage === 'partial' ? 'Предварительный итог' : 'Итого'}
          </b>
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
          Подобрано позиций · {o.processedCount} из {o.totalCount}
          {o.stage === 'matching' &&
            o.processedCount > 0 &&
            '. После подбора последней сумма может измениться.'}
        </p>
        {o.invoice ? (
          <>
            <a className="primary" href={o.invoice.url} download={o.invoice.filename}>
              <Download size={18} />
              Скачать счёт <span>PDF</span>
            </a>
            <div className="note">Счёт № {o.invoice.number}</div>
          </>
        ) : (
          <p className="mt-auto">Счёт появится после подбора товаров.</p>
        )}
      </section>
    </div>
  )
}
