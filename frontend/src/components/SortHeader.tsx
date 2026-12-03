import type { SortDirection } from '../hooks/useSort'

type Props = {
  title: string
  active: boolean
  direction: SortDirection
  onClick: () => void
  numeric?: boolean
}

// Заголовок столбца, по которому можно сортировать. Стрелка только у текущего.
export function SortHeader({ title, active, direction, onClick, numeric = false }: Props) {
  let ariaSort: 'ascending' | 'descending' | 'none' = 'none'
  if (active) ariaSort = direction === 'asc' ? 'ascending' : 'descending'

  return (
    <th className={numeric ? 'num' : ''} aria-sort={ariaSort}>
      <button type="button" className={active ? 'sort-btn active' : 'sort-btn'} onClick={onClick}>
        {title}
        <span className="sort-arrow">{active ? (direction === 'asc' ? '▲' : '▼') : ''}</span>
      </button>
    </th>
  )
}
