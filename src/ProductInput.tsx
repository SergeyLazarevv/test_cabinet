import { useEffect, useId, useState } from 'react'
import { Search, History, Package, PenLine } from 'lucide-react'
import { suggest, type Suggestion } from './api'

export function ProductInput({
  value,
  change,
}: {
  value: string
  change: (v: { clientName: string; unit?: string }) => void
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [options, setOptions] = useState<Suggestion[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    setState('loading')
    setOptions([])
    setActive(-1)
    const timer = setTimeout(async () => {
      try {
        const rows = await suggest(value.trim(), controller.signal)
        if (!controller.signal.aborted) {
          setOptions(rows)
          setState('ready')
        }
      } catch {
        if (!controller.signal.aborted) setState('error')
      }
    }, 150)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [open, value])
  useEffect(() => {
    if (active >= 0) document.getElementById(id + active)?.scrollIntoView({ block: 'nearest' })
  }, [active, id])
  function choose(i: number) {
    const item = options[i]
    if (item) change({ clientName: item.name, unit: item.unit })
    setOpen(false)
  }
  const count = options.length + (value.trim() ? 1 : 0)
  return (
    <div className="finder">
      <label htmlFor={id}>Наименование и характеристики</label>
      <div className="findbox">
        <Search size={17} />
        <input
          id={id}
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? id + 'list' : undefined}
          aria-activedescendant={open && active >= 0 ? id + active : undefined}
          required
          pattern=".*\S.*"
          maxLength={250}
          placeholder="Название, артикул или свой вариант"
          value={value}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            change({ clientName: e.target.value })
            setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false)
              return
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              setOpen(true)
              if (count)
                setActive(
                  e.key === 'ArrowDown'
                    ? (active + 1) % count
                    : active <= 0
                      ? count - 1
                      : active - 1,
                )
            } else if (e.key === 'Enter' && open) {
              e.preventDefault()
              choose(active)
            }
          }}
        />
      </div>
      {open && (
        <div
          className="suggestions"
          role="listbox"
          id={id + 'list'}
          aria-label="Подсказки"
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="resultHint" role="status">
            {state === 'error'
              ? 'Поиск недоступен. Введите название вручную.'
              : state === 'loading'
                ? 'Ищем товары…'
                : !options.length
                  ? 'Нет совпадений'
                  : value.trim()
                    ? 'Подходящие товары'
                    : 'Из ваших заявок'}
          </div>
          {options.map((item, i) => (
            <div
              role="option"
              key={i}
              id={id + i}
              aria-selected={active === i}
              onClick={() => choose(i)}
            >
              {item.recent ? <History size={16} /> : <Package size={16} />}
              <div>
                {item.name}
                <p>
                  {[item.recent ? 'Из заявок' : 'Справочник', item.sku].filter(Boolean).join(' · ')}
                </p>
              </div>
              <b>{item.unit}</b>
            </div>
          ))}
          {value.trim() && (
            <div
              className="manual"
              role="option"
              id={id + options.length}
              aria-selected={active === options.length}
              onClick={() => choose(options.length)}
            >
              <PenLine size={16} />
              Оставить своё название
            </div>
          )}
        </div>
      )}
    </div>
  )
}
