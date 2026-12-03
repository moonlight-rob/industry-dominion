import type { DragEvent } from 'react'
import { LAND_INFO } from '../../game/cardInfo'
import type { CardInstance, GameView, Side } from '../../game/types'
import { CardView } from './CardView'

type Props = {
  game: GameView
  // выкладываемая карта (клик или drag)
  placing: CardInstance | null
  onPlace: (lane: number) => void
  onPlaySpell: () => void
  onMyCardClick: (lane: number, slot: 'unit' | 'building') => void
  onHover: (instance: CardInstance | null) => void
}

// иначе drop не сработает
function allowDrop(event: DragEvent) {
  event.preventDefault()
}

// поле: 4 зоны x 2 стороны
export function Board(props: Props) {
  const { placing, onPlaySpell } = props
  // директива без зоны: бросать куда угодно
  const freeSpell = placing !== null && placing.card.type === 'spell' && !placing.card.needsLane

  return (
    <div className="board">
      <LaneRow side="opponent" {...props} />
      <div />
      <LaneRow side="me" {...props} />

      {freeSpell && (
        <div className="spell-drop" onDragOver={allowDrop} onDrop={onPlaySpell} onClick={onPlaySpell}>
          Отпустите карту на поле, чтобы применить
        </div>
      )}
    </div>
  )
}

type RowProps = Props & { side: Side }

function LaneRow(props: RowProps) {
  const { side, game } = props
  return (
    <div className={`board-row row-${side}`}>
      {game.players[side].lanes.map((_, index) => (
        <Zone key={index} {...props} index={index} />
      ))}
    </div>
  )
}

type ZoneProps = RowProps & { index: number }

// зона = участок + юнит + постройка
function Zone({ side, game, placing, index, onPlace, onMyCardClick, onHover }: ZoneProps) {
  const player = game.players[side]
  const land = player.lands[index]
  const { unit, building } = player.lanes[index]

  // куда можно бросить - прислал сервер (placing.lanes)
  const laneOk = placing !== null && (placing.lanes ?? []).includes(index)
  const laneSpell = placing !== null && placing.card.needsLane
  // юнит/постройка - только моя сторона, директива в зону - обе стороны этой зоны
  const isTarget = laneOk && (side === 'me' || laneSpell)
  // кого заменим
  let replaced: CardInstance | null = null
  if (isTarget && side === 'me' && placing && !laneSpell) {
    replaced = placing.card.type === 'unit' ? unit : building
  }

  function clickHandler(slot: 'unit' | 'building') {
    if (side !== 'me' || isTarget || game.spectator) return undefined
    return () => onMyCardClick(index, slot)
  }

  return (
    <div
      className={`slot unit-slot zone${isTarget ? ' slot-target' : ''}`}
      onClick={isTarget ? () => onPlace(index) : undefined}
      onDragOver={isTarget ? allowDrop : undefined}
      onDrop={isTarget ? () => onPlace(index) : undefined}
    >
      {/* участок - у линии фронта */}
      <span className={`land-plate land-${land.landType}${land.disabled ? ' land-disabled' : ''}`}>
        {land.disabled ? 'заглушён' : LAND_INFO[land.landType].label}
      </span>

      {unit && (
        <div className="zone-unit">
          <CardView instance={unit} size="mini" glow={unit.canFlip} onClick={clickHandler('unit')} onHover={onHover} />
        </div>
      )}

      {/* есть юнит: постройка полоской. нет юнита: целиком */}
      {building && unit && (
        <div className="zone-building-peek">
          <CardView instance={building} size="strip" glow={building.canFlip} onClick={clickHandler('building')} onHover={onHover} />
          {/* hover: целая карта поверх юнита */}
          <div className="zone-building-full">
            <CardView instance={building} size="mini" />
          </div>
        </div>
      )}
      {building && !unit && (
        <div className="zone-unit">
          <CardView instance={building} size="mini" glow={building.canFlip} onClick={clickHandler('building')} onHover={onHover} />
        </div>
      )}

      {replaced && <span className="slot-warning">заменит</span>}
    </div>
  )
}
