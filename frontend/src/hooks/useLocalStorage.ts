import { useState } from 'react'

// Тот же useState, только значение не пропадает после F5.
export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key)
      return saved ? (JSON.parse(saved) as T) : initialValue
    } catch {
      // Бывает, что браузер не даёт localStorage. Тогда берём значение по умолчанию.
      return initialValue
    }
  })

  function save(newValue: T) {
    setValue(newValue)
    try {
      localStorage.setItem(key, JSON.stringify(newValue))
    } catch {
      // Не сохранилось - ну и ладно, на этой вкладке всё равно работает.
    }
  }

  return [value, save] as const
}
