import { useEffect, useId, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react'
import { formName, useI18n } from '../../shared/i18n'
import { ayurvedicName, type Reference } from '../composition'
import type { Suggestion } from '../identify'
import { getMatcher } from './client'
import { Mixed } from '../../shared/ui/Mixed'
import { describeChoice } from './describe'

interface Props {
  reference: Reference | null
  onSubmit(text: string): void
  onPick(suggestion: Suggestion): void
}

export function Combobox({ reference, onSubmit, onPick }: Props) {
  const { lang, t } = useI18n()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [found, setFound] = useState<{ query: string; list: Suggestion[] }>({ query: '', list: [] })
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const latest = useRef('')

  const query = text.trim()
  latest.current = query
  useEffect(() => {
    if (!query) return
    getMatcher()
      .suggest(query)
      .then((list) => {
        if (latest.current !== query) return
        setFound({ query, list })
        setActive(-1)
      })
      .catch(() => {}) // the load error is shown by the list; free text still queues
  }, [query])

  // Keep the previous results while the next ones arrive, so the list does not flicker.
  const list = query ? found.list : []
  const expanded = open && list.length > 0

  useEffect(() => {
    if (active >= 0) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [active, id])

  const reset = () => {
    setText('')
    setOpen(false)
    setActive(-1)
    setFound({ query: '', list: [] })
    input.current?.focus()
  }

  const choose = (s: Suggestion) => {
    onPick(s)
    reset()
  }

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!query) return input.current?.focus()
    onSubmit(query)
    reset()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!list.length) return
      setOpen(true)
      const step = e.key === 'ArrowDown' ? 1 : -1
      // -1 is the text itself; the arrows move round it and the options.
      setActive(expanded ? ((active + step + 1 + list.length + 1) % (list.length + 1)) - 1 : e.key === 'ArrowDown' ? 0 : list.length - 1)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (expanded && list[active]) choose(list[active])
      else submit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      if (expanded) {
        setOpen(false)
        setActive(-1)
      } else setText('')
    }
  }

  const onPaste = (e: ClipboardEvent) => {
    const pasted = e.clipboardData.getData('text')
    if (!/[\r\n]/.test(pasted.trim())) return
    e.preventDefault()
    onSubmit(pasted)
    reset()
  }

  const settled = open && query !== '' && found.query === query
  return (
    <form className="combo" onSubmit={submit} autoComplete="off">
      <label htmlFor={`${id}-input`}>{t('inputLabel')}</label>
      <div className="combo-row">
        <input
          ref={input}
          id={`${id}-input`}
          type="text"
          role="combobox"
          aria-expanded={expanded}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={expanded && active >= 0 ? `${id}-${active}` : undefined}
          aria-describedby={`${id}-hint`}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          placeholder={t('inputPlaceholder')}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setOpen(true)
            setActive(-1)
          }}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
        />
        <button type="submit" className="btn btn-primary">
          {t('add')}
        </button>
        <ul id={`${id}-list`} role="listbox" aria-label={t('suggestionsLabel')} className="combo-list" hidden={!expanded}>
          {list.map((s, i) => (
            <li
              key={s.name}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              // keep focus in the input while choosing
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(s)}
            >
              <span className="combo-name">
                <span>
                  <Mixed text={ayurvedicName(lang, s, reference?.ayurveda ?? null)} />
                </span>
                {s.form && <span className="combo-form">{formName(lang, s.form)}</span>}
              </span>
              <span className="combo-comp">
                <Mixed text={reference ? describeChoice(lang, s, reference) : ''} />
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p id={`${id}-hint`} className="combo-hint">
        {t('inputHint')}
      </p>
      <p className="visually-hidden" role="status">
        {settled ? (found.list.length ? t('suggestionsCount', { count: found.list.length }) : t('suggestionsNone')) : ''}
      </p>
    </form>
  )
}
