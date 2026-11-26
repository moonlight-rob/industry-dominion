import { whyCannotPlay } from '../../game/engine'
import type { CardInstance, GameState } from '../../game/types'
import { CardBack, CardView } from './CardView'

type Props = {
  game: GameState
  selectedId: string | null
  onSelect: (instance: CardInstance) => void
  onHover: (instance: CardInstance | null) => void
  onDragStart: (instance: CardInstance) => void
  onDragEnd: () => void
}

// рука: веер, играбельные подсвечены
export function Hand({ game, selectedId, onSelect, onHover, onDragStart, onDragEnd }: Props) {
  const hand = game.players.me.hand
  // больше карт = сильнее наезжают
  const overlap = hand.length > 5 ? -30 - (hand.length - 5) * 12 : -10

  return (
    <div className="hand">
      {hand.map((instance, index) => {
        const reason = whyCannotPlay(game, 'me', instance)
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
export function OpponentHand({ count }: { count: number }) {
  const middle = (count - 1) / 2
  return (
    <div className="opponent-hand" aria-label={`Карт на руке у соперника: ${count}`}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="opponent-card" style={{ transform: `rotate(${(index - middle) * -3}deg)` }}>
          <CardBack />
        </div>
      ))}
    </div>
  )
}
