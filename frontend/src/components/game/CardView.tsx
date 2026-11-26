import type { DragEvent } from 'react'
import { LAND_INFO, TYPE_LABEL } from '../../game/cards'
import { attackOf, card, healthLeft } from '../../game/engine'
import type { CardInstance } from '../../game/types'

type Props = {
  instance: CardInstance
  // full - рука/осмотр, mini - поле, strip - постройка под юнитом
  size: 'full' | 'mini' | 'strip'
  // можно сыграть / можно форсаж
  glow?: boolean
  selected?: boolean
  dimmed?: boolean
  onClick?: () => void
  onHover?: (instance: CardInstance | null) => void
  draggable?: boolean
  onDragStart?: (event: DragEvent) => void
  onDragEnd?: () => void
}

// слева защита, справа атака, сверху цена лампами
export function CardView(props: Props) {
  const { instance, size, glow, selected, dimmed, onClick, onHover, draggable, onDragStart, onDragEnd } = props
  const template = card(instance)

  if (size === 'strip') {
    return <BuildingStrip {...props} />
  }

  const classes = ['card', `card-${size}`, `card-type-${template.type}`, `land-${template.landType}`, `state-${instance.state}`]
  if (glow) classes.push('card-glow')
  if (selected) classes.push('card-selected')
  if (dimmed) classes.push('card-dimmed')
  if (onClick) classes.push('card-clickable')

  const isUnit = template.type === 'unit'

  return (
    <div
      className={classes.join(' ')}
      onClick={onClick}
      onMouseEnter={() => onHover?.(instance)}
      onMouseLeave={() => onHover?.(null)}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      aria-label={template.name}
    >
      {/* арт - пока цвет участка */}
      <div className="card-art" />

      {/* цена = сколько ламп горит */}
      <CostLamp lit={template.cost >= 1} position="left" />
      <CostLamp lit={template.cost >= 2} position="right" />

      {/* статы только у юнитов */}
      <span className="card-shield card-defense" title="Защита">
        {isUnit ? healthLeft(instance) : '-'}
      </span>
      <span
        className={instance.tempAttack > 0 ? 'card-shield card-attack card-attack-up' : 'card-shield card-attack'}
        title="Атака"
      >
        {isUnit ? attackOf(instance) : '-'}
      </span>

      <div className="card-paper">
        <div className="card-name">{template.name}</div>
        {size === 'full' && (
          <div className="card-type">
            {TYPE_LABEL[template.type]}
            <span className="card-land">{LAND_INFO[template.landType].label}</span>
          </div>
        )}
        {/* на поле текст виден только при hover */}
        <div className="card-text">{template.text}</div>
      </div>

      {size === 'mini' && instance.damage > 0 && <span className="card-damage">-{instance.damage}</span>}
    </div>
  )
}

function CostLamp({ lit, position }: { lit: boolean; position: 'left' | 'right' }) {
  return <span className={`cost-lamp cost-lamp-${position}${lit ? ' cost-lamp-on' : ''}`} />
}

// плашка постройки
function BuildingStrip({ instance, glow, onClick, onHover }: Props) {
  const template = card(instance)
  const classes = ['building-strip', `state-${instance.state}`]
  if (glow) classes.push('card-glow')
  if (onClick) classes.push('card-clickable')
  return (
    <div
      className={classes.join(' ')}
      onClick={onClick}
      onMouseEnter={() => onHover?.(instance)}
      onMouseLeave={() => onHover?.(null)}
      aria-label={template.name}
    >
      <span className="building-name">{template.name}</span>
      {template.onFlip && <span className="building-flip">Ф</span>}
    </div>
  )
}

export function CardBack() {
  return <div className="card-back" />
}
