import { useState } from 'react'

export type SortDirection = 'asc' | 'desc'

// Сортировка таблицы по столбцу. Клик по тому же столбцу - разворачиваем порядок.
export function useSort<Row>(rows: Row[], startKey: keyof Row, startDirection: SortDirection = 'desc') {
  const [sortKey, setSortKey] = useState<keyof Row>(startKey)
  const [direction, setDirection] = useState<SortDirection>(startDirection)

  function sortBy(key: keyof Row) {
    if (key === sortKey) {
      setDirection(direction === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      // Новый столбец сначала по убыванию: больше побед, свежее дата.
      setDirection('desc')
    }
  }

  // Копируем, потому что sort меняет массив на месте.
  const sorted = [...rows].sort((a, b) => {
    const first = a[sortKey]
    const second = b[sortKey]
    let result = 0
    if (typeof first === 'number' && typeof second === 'number') {
      result = first - second
    } else {
      // Строки сравниваем по-русски, без учёта регистра.
      result = String(first).localeCompare(String(second), 'ru', { sensitivity: 'base' })
    }
    return direction === 'asc' ? result : -result
  })

  return { sorted, sortKey, direction, sortBy }
}
