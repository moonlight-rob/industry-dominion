import type { CardInstance } from '../../game/types'
import { CardBack, CardView } from './CardView'

type Props = {
  hand: CardInstance[]
  // не мой ход - всё серое
  canAct: boolean
  selectedId: string | null
  onSelect: (instance: CardInstance) => void
  onHover: (instance: CardInstance | null) => void
  onDragStart: (instance: CardInstance) => void
  onDragEnd: () => void
}

// рука: веер, играбельные подсвечены
export function Hand({ hand, canAct, selectedId, onSelect, onHover, onDragStart, onDragEnd }: Props) {
  // больше карт = сильнее наезжают
  const overlap = hand.length > 5 ? -30 - (hand.length - 5) * 12 : -10

  return (
    <div className="hand">
      {hand.map((instance, index) => {
        // причину считает сервер. null = можно сыграть
        const reason = canAct ? (instance.reason ?? null) : 'Сейчас ход соперника'
        // наклон + дуга = веер
        const middle = (hand.length - 1) / 2
        const shift = index - middle
        return (
          <div
            key={instance.instanceId}
            className="hand-card"
            style={{
              transform: `translateY(${Math.abs(shift) * 6}px) rotate(${shift * 3}deg)`,
              marginLeft: index === 0 ? 0 : overlap,
            }}
            title={reason ?? 'Перетащите на поле или нажмите'}
          >
            <CardView
              instance={instance}
              size="full"
              glow={reason === null}
              dimmed={reason !== null}
              selected={instance.instanceId === selectedId}
              onClick={() => onSelect(instance)}
              onHover={onHover}
              draggable={reason === null}
              onDragStart={(event) => {
                event.dataTransfer.setData('text/plain', instance.instanceId)
                onDragStart(instance)
              }}
              onDragEnd={onDragEnd}
            />
          </div>
        )
      })}
    </div>
  )
}

// у соперника только рубашки
// bottom - для зрителя: рука нижнего игрока тоже рубашками
type BacksProps = { count: number; back: string; bottom?: boolean }

export function OpponentHand({ count, back, bottom = false }: BacksProps) {
  const middle = (count - 1) / 2
  return (
    <div className={bottom ? 'opponent-hand hand-bottom' : 'opponent-hand'} aria-label={`Карт на руке: ${count}`}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="opponent-card" style={{ transform: `rotate(${(index - middle) * -3}deg)` }}>
          <CardBack back={back} />
        </div>
      ))}
    </div>
  )
}
