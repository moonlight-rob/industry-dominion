import { useState } from 'react'

// Как useState, только значение переживает перезагрузку страницы.
// Пример: const [settings, setSettings] = useLocalStorage('dominion_settings', defaults)
export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key)
      return saved ? (JSON.parse(saved) as T) : initialValue
    } catch {
      // браузер может запретить хранилище, тогда просто берём значение по умолчанию
      return initialValue
    }
  })

  function save(newValue: T) {
    setValue(newValue)
    try {
      localStorage.setItem(key, JSON.stringify(newValue))
    } catch {
      // не получилось сохранить - не страшно, на этой вкладке всё равно работает
    }
  }

  return [value, save] as const
}
