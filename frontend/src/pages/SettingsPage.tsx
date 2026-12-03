import { useEffect, useState } from 'react'
import { ChangeEmailForm } from '../components/ChangeEmailForm'
import { defaultSettings, useSettings, type Keybinds, type Settings } from '../context/SettingsContext'

const keybindTitles: Record<keyof Keybinds, string> = {
  attack: 'Завершить ход',
  draw: 'Взять карту за действие',
  log: 'Открыть лог матча',
  emotes: 'Открыть эмоции',
}

export function SettingsPage() {
  const { settings, saveSettings } = useSettings()
  // Правим копию, а настоящие настройки меняем только по "Сохранить".
  const [draft, setDraft] = useState<Settings>(settings)
  // Какой бинд сейчас ждёт клавишу.
  const [waitingFor, setWaitingFor] = useState<keyof Keybinds | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!waitingFor) return

    function onKey(event: KeyboardEvent) {
      event.preventDefault()
      // Esc - передумали.
      if (event.key === 'Escape') {
        setWaitingFor(null)
        return
      }
      let key = event.key
      if (key === ' ') key = 'Space'
      else if (key.length === 1) key = key.toUpperCase()
      setDraft((old) => ({ ...old, keybinds: { ...old.keybinds, [waitingFor as string]: key } }))
      setWaitingFor(null)
      setMessage('')
    }

    window.addEventListener('keydown', onKey)
    // Снимаем слушатель, а то их наберётся куча.
    return () => window.removeEventListener('keydown', onKey)
  }, [waitingFor])

  // Одна клавиша на два действия - так нельзя.
  const usedKeys = Object.values(draft.keybinds)
  const hasConflict = new Set(usedKeys).size !== usedKeys.length

  function save() {
    saveSettings(draft)
    setMessage('Настройки сохранены')
  }

  function reset() {
    setDraft(defaultSettings)
    saveSettings(defaultSettings)
    setMessage('Вернули настройки по умолчанию')
  }

  return (
    <main className="page">
      <h1 className="page-title">Настройки</h1>

      <div className="grid-2">
        <section className="panel">
          <h2>Клиент</h2>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={draft.potatoMode}
              onChange={(e) => setDraft({ ...draft, potatoMode: e.target.checked })}
            />
            Режим картошки (без анимаций, для слабых компьютеров)
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={draft.showHints}
              onChange={(e) => setDraft({ ...draft, showHints: e.target.checked })}
            />
            Показывать подсказки в матче
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={draft.muteOpponentEmotes}
              onChange={(e) => setDraft({ ...draft, muteOpponentEmotes: e.target.checked })}
            />
            Скрывать эмоции соперника
          </label>
        </section>

        <section className="panel">
          <h2>Клавиши в матче</h2>
          {(Object.keys(keybindTitles) as (keyof Keybinds)[]).map((action) => (
            <div key={action} className="keybind">
              <span>{keybindTitles[action]}</span>
              <button
                type="button"
                className={waitingFor === action ? 'key-btn waiting' : 'key-btn'}
                onClick={() => setWaitingFor(action)}
              >
                {waitingFor === action ? 'Нажмите...' : draft.keybinds[action]}
              </button>
            </div>
          ))}
          <p className="muted small">Нажмите на кнопку и затем клавишу. Esc - отмена.</p>
          {hasConflict && <p className="form-error">Одна клавиша назначена на два действия</p>}
        </section>
      </div>

      <section className="panel">
        {message && <p className="form-ok">{message}</p>}
        <div className="row">
          <button className="btn btn-primary" onClick={save} disabled={hasConflict}>
            Сохранить
          </button>
          <button className="btn btn-ghost" onClick={reset}>
            Сбросить всё
          </button>
        </div>
      </section>

      <section className="panel">
        <h2>Почта</h2>
        <ChangeEmailForm />
      </section>
    </main>
  )
}
