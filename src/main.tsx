import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  ChevronRight,
  Sun,
  Moon,
  UserRound,
  Plus,
  RefreshCw,
  Truck,
} from 'lucide-react'
import '@fontsource-variable/manrope'
import './style.css'
import { getOrder, getOrders, getProfile, type Listing, type Order } from './api'
import { Summary, stages, money } from './Summary'
import { Positions } from './Positions'
import { Activity } from './Activity'
import { PartialDelivery } from './PartialDelivery'
import { NewOrder, repeatOrder } from './NewOrder'

const start = import.meta.env.VITE_API_URL
  ? null
  : import('./mocks/browser').then((m) => m.startMocks())
const date = (s: string) =>
  new Date(s).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })
function Profile({ payer: p }: { payer: Order['payer'] }) {
  return (
    <section className="panel">
      <h2>
        <Building2 size={21} />
        Плательщик
      </h2>
      <h3>{p.name}</h3>
      <dl>
        {Object.entries({ ИНН: p.inn, КПП: p.kpp, Адрес: p.address, Почта: p.email }).map(
          ([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ),
        )}
      </dl>
    </section>
  )
}
function List({ orders, compact = false }: { orders: Listing[]; compact?: boolean }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const term = query.trim().toLowerCase().replace(/^№\s*/, '')
  const visible = compact
    ? orders.slice(0, 3)
    : orders.filter(
        (o) =>
          (!status || o.stage === status) &&
          [o.number, ...o.names].some((v) => v.toLowerCase().includes(term)),
      )
  return (
    <section className="panel list">
      <h2>{compact ? 'Последние заявки' : 'Мои заявки'}</h2>
      {!compact && (
        <div className="listFilters">
          <input
            type="search"
            aria-label="Поиск заявок"
            placeholder="Номер или товар"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label="Статус заявки"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">Все статусы</option>
            {stages.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      )}
      {!visible.length && orders.length > 0 && (
        <p>
          Заявки не найдены.{' '}
          <button
            onClick={() => {
              setStatus('')
              setQuery('')
            }}
          >
            Сбросить фильтры
          </button>
        </p>
      )}
      {visible.map((o) => (
        <a href={'#/orders/' + o.number} className="record" key={o.number}>
          <div className="meta">
            <b>№ {o.number}</b>
            <span>{date(o.createdAt)}</span>
          </div>
          <small
            className={
              o.stage === 'delivered' ? 'paid' : o.stage === 'approval' ? 'waiting' : 'badge'
            }
          >
            {stages.find((s) => s.key === o.stage)?.label}
          </small>
          <p>
            {o.names.find((n) => n.toLowerCase().includes(term)) ?? o.firstItem}
            {o.totalCount > 1 ? ' и ещё ' + (o.totalCount - 1) : ''}
          </p>
          {!compact && <b>{o.totalKopecks === null ? 'Цена уточняется' : money(o.totalKopecks)}</b>}
          <ChevronRight size={18} />
        </a>
      ))}
      {!orders.length && <p>Здесь появятся ваши заявки.</p>}
      {compact && (
        <a className="more" href="#/account">
          Все заявки
          <ArrowRight size={16} />
        </a>
      )}
    </section>
  )
}
function Detail({ order: o, update }: { order: Order; update: (o: Order) => void }) {
  return (
    <>
      <a className="back" href="#/account">
        <ArrowLeft size={17} />
        Мои заявки
      </a>
      <div className="heading">
        <h1>Заявка № {o.number}</h1>
        <div className="flex items-center flex-wrap gap-3">
          <p>{date(o.createdAt)}</p>
          <button className="add repeat" onClick={() => repeatOrder(o)}>
            Повторить заявку
          </button>
        </div>
      </div>
      <Summary order={o} />
      {o.shipments.length > 0 && <PartialDelivery order={o} update={update} />}
      <Activity order={o} update={update} />
      <section className="shipment">
        {!o.shipment && (
          <span>
            {o.delivery.method === 'pickup' ? 'Самовывоз' : 'Адрес доставки'}
            <b>{o.delivery.address}</b>
          </span>
        )}
        {o.delivery.date && (
          <span>
            Желаемая дата<b>{date(o.delivery.date + 'T12:00:00')}</b>
          </span>
        )}
        {o.shipment && (
          <>
            <b className="flex items-center gap-2">
              <Truck size={20} />
              Доставка
            </b>
            <span>
              Отправитель<b>{o.shipment.sender}</b>
            </span>
            <span>
              Откуда<b>{o.shipment.origin}</b>
            </span>
            <span>
              Куда<b>{o.shipment.destination}</b>
            </span>
            {o.shipment.deliveryDate && (
              <span>
                {o.shipment.delivered ? 'Доставлено' : 'Ожидаемая доставка'}
                <b>{o.shipment.deliveryDate}</b>
              </span>
            )}
          </>
        )}
        <details>
          <summary>Реквизиты покупателя · {o.payer.name}</summary>
          <Profile payer={o.payer} />
        </details>
        {o.comment && (
          <p className="whitespace-pre-wrap">
            <b>Комментарий</b>
            {o.comment}
          </p>
        )}
      </section>
      <Positions items={o.items} />
    </>
  )
}

type Page = { order: Order } | { payer: Order['payer']; orders: Listing[] }
function PageBody({ route }: { route: string }) {
  const [page, setPage] = useState<Page>()
  const [error, setError] = useState(false)
  const [notification, notify] = useState('')
  const [attempt, retry] = useState(0)
  const id = route.match(/^#\/orders\/(.+)$/)?.[1]

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let timer: number | undefined
    let previous = new Map<string, string>()
    async function load() {
      await start
      if (signal.aborted) return
      let result: Page
      if (id) result = { order: await getOrder(id, signal) }
      else {
        const [payer, orders] = await Promise.all([getProfile(signal), getOrders(signal)])
        result = { payer, orders }
      }

      if (signal.aborted) return
      const rows = 'order' in result ? [result.order] : result.orders
      const changed = rows.filter(
        (o) => previous.has(o.number) && previous.get(o.number) !== o.stage,
      )
      if (changed.length)
        notify(
          changed
            .map((o) => '№ ' + o.number + ' · ' + stages.find((s) => s.key === o.stage)?.label)
            .join(', '),
        )
      previous = new Map(rows.map((o) => [o.number, o.stage]))
      setPage(result)
      setError(false)
      const waiting =
        'order' in result
          ? result.order.stage === 'received'
          : result.orders.some((o) => o.stage === 'received')
      if (waiting) timer = window.setTimeout(refresh, 5000)
    }
    const refresh = () =>
      load().catch(() => {
        if (!signal.aborted) setError(true)
      })
    refresh()

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [id, attempt])
  const account = route === '#/account'
  const feedback =
    !error && notification ? (
      <div role="status" className="notice">
        Статус обновлён · {notification}
        <button onClick={() => notify('')}>Закрыть</button>
      </div>
    ) : error ? (
      <section role="alert" className="feedback">
        <h2>Не удалось загрузить данные</h2>
        <button className="primary" onClick={() => retry(attempt + 1)}>
          <RefreshCw size={18} />
          Повторить
        </button>
      </section>
    ) : null
  if (!page)
    return (
      feedback ?? (
        <div role="status" className="loading motion-safe:animate-pulse">
          Загрузка…
          <section />
        </div>
      )
    )
  if ('order' in page)
    return (
      <>
        {feedback}
        <Detail order={page.order} update={(order) => setPage({ order })} />
      </>
    )
  return (
    <>
      {feedback}
      {account ? (
        <>
          <div className="heading">
            <h1>Личный кабинет</h1>
            <a className="primary" href="#/">
              <Plus size={18} />
              Новая заявка
            </a>
          </div>
          <div className="workspace">
            <List orders={page.orders} />
            <Profile payer={page.payer} />
          </div>
        </>
      ) : (
        <>
          <h1 className="heading">Создание заявки</h1>
          <div className="workspace">
            <NewOrder address={page.payer.address} />
            <aside>
              <List orders={page.orders} compact />
              <a className="company" href="#/account">
                <Building2 size={18} />
                {page.payer.name}
                <ChevronRight size={16} />
              </a>
            </aside>
          </div>
        </>
      )}
    </>
  )
}

function App() {
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  const [route, navigate] = useState(location.hash)
  useEffect(() => {
    const change = () => {
      navigate(location.hash)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])
  const home = !route || route === '#/'
  return (
    <>
      <header>
        <div className="wrap flex items-center">
          <a href="#/" className="flex items-center">
            <img width="35" src={import.meta.env.BASE_URL + 'mark.svg'} alt="" />
            <strong className="brand">Гектор</strong>
          </a>
          <nav>
            <a href="#/" aria-current={home ? 'page' : undefined}>
              <Plus size={18} />
              Новая заявка
            </a>
            <a href="#/account" aria-current={!home ? 'page' : undefined}>
              <UserRound size={18} />
              Кабинет
            </a>
          </nav>
          <button
            className="theme"
            aria-label={dark ? 'Светлая тема' : 'Тёмная тема'}
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>
      </header>
      <main className="wrap">
        <PageBody key={route} route={route} />
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
