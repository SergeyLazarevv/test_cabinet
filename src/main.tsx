import { createRoot } from 'react-dom/client'
import { useEffect, useState, useRef } from 'react'
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Sun,
  Moon,
  PanelsTopLeft,
  X,
  RefreshCw,
} from 'lucide-react'
import '@fontsource-variable/manrope'
import './style.css'
import { getOrder, type Order, type Scenario } from './api'
import { Summary, stages } from './Summary'
import { Positions } from './Positions'

const mocks = import.meta.env.VITE_API_URL ? null : import('./mocks/browser')
const started = mocks?.then((m) => m.startMocks())

function Buyer({ payer }: { payer: Order['payer'] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button className="buyer" onClick={() => dialog.current?.showModal()}>
        <Building2 size={18} />
        {payer.name}
        <ChevronRight size={16} />
      </button>
      <dialog ref={dialog} aria-labelledby="details">
        <div className="flex items-center justify-between">
          <h2 id="details">Реквизиты плательщика</h2>
          <button aria-label="Закрыть" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <dl>
          {Object.entries({
            Покупатель: payer.name,
            ИНН: payer.inn,
            КПП: payer.kpp,
            Адрес: payer.address,
            Почта: payer.email,
          }).map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p>Учебные реквизиты. Не для реальных платежей.</p>
      </dialog>
    </>
  )
}

function App() {
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  const [scenario, setScenario] = useState<Scenario>('matching')
  const [order, setOrder] = useState<Order>()
  const [error, setError] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      setError(false)
      setOrder(undefined)
      await started
      if (signal.aborted) return
      const mock = await mocks
      mock?.selectScenario(scenario)
      const result = await getOrder('853933', signal)
      if (!signal.aborted) setOrder(result)
    }
    load().catch(() => {
      if (!signal.aborted) setError(true)
    })
    return () => controller.abort()
  }, [scenario, attempt])
  return (
    <>
      <header>
        <div className="wrap flex items-center">
          <img width="35" src={import.meta.env.BASE_URL + 'mark.svg'} alt="" />
          <strong className="brand">Гектор</strong>
          <span className="subtitle">Кабинет покупателя</span>
          <div className="grow" />
          {mocks && (
            <label className="demo">
              <PanelsTopLeft size={17} />
              Демо
              <ChevronDown size={15} />
              <select
                aria-label="Демо-сценарий"
                value={scenario}
                onChange={(e) => setScenario(e.target.value as Scenario)}
              >
                {stages.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.title}
                  </option>
                ))}
                <option value="error">Ошибка загрузки</option>
              </select>
            </label>
          )}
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
        {error ? (
          <section role="alert" className="feedback">
            <h2>Не удалось загрузить заявку</h2>
            <button
              className="primary"
              onClick={() => {
                if (scenario === 'error') setScenario('matching')
                else retry(attempt + 1)
              }}
            >
              <RefreshCw size={18} />
              Повторить
            </button>
          </section>
        ) : order ? (
          <>
            <div className="heading">
              <h1>Заявка № {order.number}</h1>
              <Buyer payer={order.payer} />
            </div>
            <Summary order={order} />
            <Positions items={order.items} />
          </>
        ) : (
          <div role="status" className="loading motion-safe:animate-pulse">
            <span>Загружаем заявку…</span>
            <section />
            <section />
          </div>
        )}
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
