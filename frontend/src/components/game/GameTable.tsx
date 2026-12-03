import { useEffect, useState } from 'react'
import { useSettings } from '../../context/SettingsContext'
import type { CardInstance, GameView, Side } from '../../game/types'
import { Board } from './Board'
import { CardView } from './CardView'
import { ActionLamps, DeckPile, HpBar, TurnTimer } from './Gauges'
import { Hand, OpponentHand } from './Hand'
import {
  CoinFlip,
  DiscardPile,
  DiscardViewer,
  EmotePanel,
  GameLog,
  GameOverModal,
  MatchMenu,
  ReconnectOverlay,
} from './Overlays'

type Props = {
  game: GameView
  // ход на сервер: play / draw / flip / endTurn / surrender
  onAction: (action: string, data?: Record<string, unknown>) => void
  onEmote: (text: string) => void
  // базовые + купленные
  emotes: string[]
  emote: { side: Side; text: string; at: number } | null
  // ошибка хода от сервера
  serverError: { text: string; at: number } | null
  onLeave: () => void
  onRematch: (() => void) | null
}

// стол: только рисует то, что прислал сервер, и шлёт ему ходы
export function GameTable({ game, onAction, onEmote, emotes, emote, serverError, onLeave, onRematch }: Props) {
  const { settings } = useSettings()

  // UI, к правилам отношения не имеет
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [hovered, setHovered] = useState<CardInstance | null>(null)
  // turn - чтобы подсказка сама пропала на след. ходу
  const [hint, setHintState] = useState({ text: '', turn: 0 })
  const [discardOf, setDiscardOf] = useState<Side | null>(null)
  const [logOpen, setLogOpen] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const me = game.players.me
  const opponent = game.players.opponent
  const myTurn = game.active === 'me'
  const playing = game.phase === 'main'
  const canAct = myTurn && playing && !game.spectator && game.paused === null

  // не мой ход = ничего не выбрано
  function findInHand(id: string | null) {
    if (!canAct) return null
    return me.hand.find((c) => c.instanceId === id) ?? null
  }
  const selected = findInHand(selectedId)
  // drag важнее клика
  const placing = findInHand(dragId) ?? selected

  // часы для эмоций и ошибок: показываем 2 сек
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])
  const visibleEmote = emote && now - emote.at < 2000 && !(emote.side === 'opponent' && settings.muteOpponentEmotes) ? emote : null

  let hintText = hint.turn === game.turnNumber ? hint.text : ''
  if (serverError && now - serverError.at < 2500) hintText = serverError.text
  if (game.autoEnding) hintText = 'Ходов не осталось, завершаем ход...'
  if (!settings.showHints && !game.autoEnding) hintText = ''

  // чтобы не закрыли вкладку посреди матча случайно
  useEffect(() => {
    if (game.phase === 'finished' || game.spectator) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [game.phase, game.spectator])

  function setHint(text: string) {
    setHintState({ text, turn: game.turnNumber })
  }

  function clearChoice() {
    setSelectedId(null)
    setDragId(null)
    setHintState({ text: '', turn: 0 })
  }

  // действия игрока

  function selectCard(instance: CardInstance) {
    if (instance.reason) {
      setHint(instance.reason)
      return
    }
    // второй клик по директиве без зоны - применить
    if (selected?.instanceId === instance.instanceId) {
      if (instance.card.type === 'spell' && !instance.card.needsLane) playSpell()
      else clearChoice()
      return
    }
    setSelectedId(instance.instanceId)
    if (instance.card.type !== 'spell') setHint('Выберите подсвеченное место на поле')
    else if (instance.card.needsLane) setHint('Выберите подсвеченную зону')
    else setHint('Нажмите на поле, чтобы применить')
  }

  function startDrag(instance: CardInstance) {
    setSelectedId(null)
    setDragId(instance.instanceId)
  }

  function playSpell() {
    if (!placing) return
    onAction('play', { instanceId: placing.instanceId, lane: null })
    clearChoice()
  }

  function placeCard(lane: number) {
    if (!placing) return
    onAction('play', { instanceId: placing.instanceId, lane })
    clearChoice()
  }

  // клик по своей карте = форсаж
  function clickMyCard(lane: number, slot: 'unit' | 'building') {
    const instance = me.lanes[lane][slot]
    if (!instance || !canAct) return
    if (instance.canFlip) {
      onAction('flip', { lane, slot })
      setHint('')
    } else if (instance.card.hasFlip) {
      setHint(game.turnNumber === 1 ? 'В первый ход форсаж нельзя' : 'Форсаж сейчас недоступен')
    } else {
      setHint('У этой карты нет форсажа')
    }
  }

  // бой внутри "Завершить ход", считает сервер
  function endTurn() {
    clearChoice()
    onAction('endTurn')
  }

  function drawCard() {
    clearChoice()
    onAction('draw')
  }

  // хоткеи из настроек (по умолчанию Space, D, L)
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      // приводим к виду "Space", "D"...
      let key = event.key
      if (key === ' ') key = 'Space'
      else if (key.length === 1) key = key.toUpperCase()

      if (key === 'Escape') {
        setSelectedId(null)
        setHintState({ text: '', turn: 0 })
      }
      if (key === settings.keybinds.log) setLogOpen((open) => !open)
      if (!canAct) return
      if (key === settings.keybinds.attack) {
        event.preventDefault()
        setSelectedId(null)
        onAction('endTurn')
      }
      if (key === settings.keybinds.draw) {
        setSelectedId(null)
        onAction('draw')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [canAct, settings.keybinds, onAction])

  let buttonText = 'Ход соперника'
  if (canAct) buttonText = 'Завершить ход'
  if (game.spectator) buttonText = 'Вы зритель'

  let phaseText = myTurn ? 'Ваш ход' : 'Ход соперника'
  if (game.spectator) phaseText = `Ходит ${game.players[game.active].name}`
  if (game.phase === 'coin') phaseText = 'Бросок монеты'
  if (game.phase === 'finished') phaseText = 'Матч окончен'

  const inspected = hovered ?? placing

  return (
    <div className="table">
      {/* фон во всю ширину */}
      <div className="layer-sky" />
      <div className="layer-desk" />
      <div className="layer-props-left" />
      <div className="layer-props-right" />

      {/* 1280x963, внутри всё по координатам */}
      <div className="table-core">
        <div className="board-paper" />
        <div className="board-frame" />
        <div className="front-line">
          <span className="front-line-diamond" />
        </div>

        {/* соперник */}
        <PlayerTag name={opponent.name} deck={opponent.deckName} side="opponent" emote={visibleEmote} active={!myTurn && playing} />
        <OpponentHand count={opponent.handCount} back={opponent.cardBack} />
        <HpBar hp={opponent.hp} side="opponent" />
        <ActionLamps actions={!myTurn ? opponent.actions : 0} side="opponent" />
        <div className={`phase ${myTurn ? 'phase-me' : 'phase-opponent'}`}>{phaseText}</div>
        <MatchMenu
          finished={game.phase === 'finished'}
          spectator={game.spectator}
          onSurrender={() => onAction('surrender')}
          onLeave={onLeave}
        />

        {/* слева */}
        <DeckPile side="opponent" count={opponent.deckCount} back={opponent.cardBack} />
        <TurnTimer
          key={`${game.turnNumber}-${game.paused ? 'pause' : 'run'}`}
          seconds={game.secondsLeft}
          running={playing && game.paused === null}
          myTurn={myTurn}
        />
        <DeckPile
          side="me"
          count={me.deckCount}
          canDraw={canAct && me.actions > 0 && me.deckCount > 0}
          onDraw={drawCard}
          showPrice={!game.spectator}
          back={me.cardBack}
        />
        <DiscardPile side="opponent" cards={opponent.discard} onOpen={() => setDiscardOf('opponent')} />
        <DiscardPile side="me" cards={me.discard} onOpen={() => setDiscardOf('me')} />

        <Board
          game={game}
          placing={placing}
          onPlace={placeCard}
          onPlaySpell={playSpell}
          onMyCardClick={clickMyCard}
          onHover={setHovered}
        />

        {/* справа */}
        <div className="inspector">
          {inspected ? (
            <CardView instance={inspected} size="full" />
          ) : (
            <p className="inspector-empty">Наведите на карту, чтобы рассмотреть её</p>
          )}
        </div>
        {!game.spectator && <EmotePanel emotes={emotes} onSend={onEmote} />}

        {/* я (у зрителя - первый игрок) */}
        <PlayerTag name={me.name} deck={me.deckName} side="me" emote={visibleEmote} active={myTurn && playing} />
        <HpBar hp={me.hp} side="me" />
        <ActionLamps actions={myTurn ? me.actions : 0} side="me" />
        <button className="btn btn-primary turn-btn" onClick={endTurn} disabled={!canAct}>
          {buttonText}
        </button>
        {hintText && <div className="hint">{hintText}</div>}

        {game.spectator ? (
          <OpponentHand count={me.handCount} back={me.cardBack} bottom />
        ) : (
          <Hand
            hand={me.hand}
            canAct={canAct}
            selectedId={selected?.instanceId ?? null}
            onSelect={selectCard}
            onHover={setHovered}
            onDragStart={startDrag}
            onDragEnd={() => setDragId(null)}
          />
        )}
      </div>

      {/* лог у края экрана, не зоны */}
      <GameLog lines={game.log} open={logOpen} onToggle={() => setLogOpen(!logOpen)} />

      {/* модалки */}
      {game.phase === 'coin' && (
        <CoinFlip firstPlayer={game.firstPlayer} firstName={game.players[game.firstPlayer].name} />
      )}
      {game.paused && game.phase === 'main' && <ReconnectOverlay key={game.paused.who} paused={game.paused} />}
      {game.phase === 'finished' && <GameOverModal game={game} onRematch={onRematch} onLeave={onLeave} />}
      {discardOf && (
        <DiscardViewer
          title={discardOf === 'me' ? 'Мой сброс' : 'Сброс соперника'}
          cards={game.players[discardOf].discard}
          onClose={() => setDiscardOf(null)}
        />
      )}
    </div>
  )
}

type TagProps = {
  name: string
  deck: string
  side: Side
  active: boolean
  emote: { side: Side; text: string } | null
}

// ник + колода + эмоция
function PlayerTag({ name, deck, side, active, emote }: TagProps) {
  return (
    <div className={`player-tag tag-${side}${active ? ' tag-active' : ''}`} title={`Колода: ${deck}`}>
      <span className="player-dot" />
      <span>{name}</span>
      {emote?.side === side && <span className="emote-bubble">{emote.text}</span>}
    </div>
  )
}
