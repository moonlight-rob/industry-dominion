import { useCallback, useEffect, useReducer, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useSettings } from '../../context/SettingsContext'
import { EMOTES } from '../../game/cards'
import { canFlip, card, createGame, isFirstTurnLimited, whyCannotPlay } from '../../game/engine'
import { gameReducer } from '../../game/gameReducer'
import type { CardInstance, Side } from '../../game/types'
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
} from './Overlays'

const TURN_SECONDS = 60
const OPPONENT_NAME = 'Бот-Котельщик'

// стол: тут состояние матча, остальные компоненты только рисуют
export function GameTable() {
  const { user } = useAuth()
  const { settings } = useSettings()
  const navigate = useNavigate()
  const myName = user?.username ?? 'Оператор'

  // матч целиком, менять только через dispatch
  const [game, dispatch] = useReducer(gameReducer, null, () => createGame(myName, OPPONENT_NAME))

  // UI, к правилам отношения не имеет
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [hovered, setHovered] = useState<CardInstance | null>(null)
  // turn - чтобы подсказка сама пропала на след. ходу
  const [hint, setHintState] = useState({ text: '', turn: 0 })
  const [discardOf, setDiscardOf] = useState<Side | null>(null)
  const [emote, setEmote] = useState<{ side: Side; text: string } | null>(null)
  const [logOpen, setLogOpen] = useState(false)

  const me = game.players.me
  const opponent = game.players.opponent
  const myTurn = game.active === 'me'
  const playing = game.phase === 'main'
  const canAct = myTurn && playing

  // не мой ход = ничего не выбрано
  function findInHand(id: string | null) {
    if (!canAct) return null
    return me.hand.find((c) => c.instanceId === id) ?? null
  }
  const selected = findInHand(selectedId)
  // drag важнее клика
  const placing = findInHand(dragId) ?? selected
  const hintText = hint.turn === game.turnNumber ? hint.text : ''

  // монета 2.5 сек
  useEffect(() => {
    if (game.phase !== 'coin') return
    const timer = setTimeout(() => dispatch({ type: 'start' }), 2500)
    return () => clearTimeout(timer)
  }, [game.phase])

  // бот: 1 действие / 0.9 сек, чтоб было видно
  useEffect(() => {
    if (!playing || myTurn) return
    const timer = setTimeout(() => dispatch({ type: 'botStep' }), 900)
    return () => clearTimeout(timer)
  }, [game, playing, myTurn])

  // таймер кончился = конец хода
  const handleTimeout = useCallback(() => {
    if (game.active !== 'me') return
    setSelectedId(null)
    dispatch({ type: 'timeout' })
  }, [game.active])

  // эмоция висит 2 сек
  useEffect(() => {
    if (!emote) return
    const timer = setTimeout(() => setEmote(null), 2000)
    return () => clearTimeout(timer)
  }, [emote])

  // чтобы не закрыли вкладку посреди матча случайно
  useEffect(() => {
    if (game.phase === 'finished') return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [game.phase])

  function setHint(text: string) {
    setHintState({ text, turn: game.turnNumber })
  }

  function clearChoice() {
    setSelectedId(null)
    setDragId(null)
    setHintState({ text: '', turn: 0 })
  }

  function sendEmote(text: string) {
    setEmote({ side: 'me', text })
    // бот отвечает в половине случаев
    if (!settings.muteOpponentEmotes && Math.random() < 0.5) {
      const answer = EMOTES[Math.floor(Math.random() * EMOTES.length)]
      setTimeout(() => setEmote({ side: 'opponent', text: answer }), 2200)
    }
  }

  // выход посреди матча = поражение
  function leaveMatch() {
    if (game.phase !== 'finished') dispatch({ type: 'surrender' })
    navigate('/play')
  }

  // действия игрока

  function selectCard(instance: CardInstance) {
    const reason = whyCannotPlay(game, 'me', instance)
    if (reason) {
      setHint(reason)
      return
    }
    // второй клик по директиве - применить
    if (selected?.instanceId === instance.instanceId) {
      if (card(instance).type === 'spell') playSpell()
      else clearChoice()
      return
    }
    setSelectedId(instance.instanceId)
    setHint(card(instance).type === 'spell' ? 'Нажмите на поле, чтобы применить' : 'Выберите подсвеченное место на поле')
  }

  function startDrag(instance: CardInstance) {
    setSelectedId(null)
    setDragId(instance.instanceId)
  }

  function playSpell() {
    if (!placing) return
    dispatch({ type: 'play', instanceId: placing.instanceId, lane: null })
    clearChoice()
  }

  function placeCard(lane: number) {
    if (!placing) return
    dispatch({ type: 'play', instanceId: placing.instanceId, lane })
    clearChoice()
  }

  // клик по своей карте = форсаж
  function clickMyCard(lane: number, slot: 'unit' | 'building') {
    const instance = me.lanes[lane][slot]
    if (!instance || !myTurn) return
    if (canFlip(game, 'me', instance)) {
      dispatch({ type: 'flip', lane, slot })
      setHint('')
    } else if (card(instance).onFlip) {
      setHint(isFirstTurnLimited(game) ? 'В первый ход форсаж нельзя' : 'Форсаж уже применён в этот ход')
    } else {
      setHint('У этой карты нет форсажа')
    }
  }

  // бой внутри finishTurn
  function endTurn() {
    clearChoice()
    dispatch({ type: 'endTurn' })
  }

  function drawCard() {
    clearChoice()
    dispatch({ type: 'draw' })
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
      if (!myTurn || !playing) return
      if (key === settings.keybinds.attack) {
        event.preventDefault()
        setSelectedId(null)
        dispatch({ type: 'endTurn' })
      }
      if (key === settings.keybinds.draw) {
        setSelectedId(null)
        dispatch({ type: 'draw' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [myTurn, playing, settings.keybinds])

  let buttonText = 'Ход соперника'
  if (canAct) buttonText = 'Завершить ход'

  let phaseText = 'Ход соперника'
  if (myTurn) phaseText = 'Ваш ход'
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
        <PlayerTag name={opponent.name} side="opponent" emote={emote} active={!myTurn && playing} />
        <OpponentHand count={opponent.hand.length} />
        <HpBar hp={opponent.hp} side="opponent" />
        <ActionLamps actions={!myTurn ? opponent.actions : 0} side="opponent" />
        <div className={`phase ${myTurn ? 'phase-me' : 'phase-opponent'}`}>{phaseText}</div>
        <MatchMenu
          finished={game.phase === 'finished'}
          onSurrender={() => dispatch({ type: 'surrender' })}
          onLeave={leaveMatch}
        />

        {/* слева */}
        <DeckPile side="opponent" count={opponent.deck.length} />
        <TurnTimer key={game.turnNumber} seconds={TURN_SECONDS} running={playing} myTurn={myTurn} onExpire={handleTimeout} />
        <DeckPile side="me" count={me.deck.length} canDraw={canAct && me.actions > 0} onDraw={drawCard} />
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
        <EmotePanel onSend={sendEmote} />

        {/* я */}
        <PlayerTag name={me.name} side="me" emote={emote} active={myTurn && playing} />
        <HpBar hp={me.hp} side="me" />
        <ActionLamps actions={myTurn ? me.actions : 0} side="me" />
        <button className="btn btn-primary turn-btn" onClick={endTurn} disabled={!canAct}>
          {buttonText}
        </button>
        {hintText && <div className="hint">{hintText}</div>}

        <Hand
          game={game}
          selectedId={selected?.instanceId ?? null}
          onSelect={selectCard}
          onHover={setHovered}
          onDragStart={startDrag}
          onDragEnd={() => setDragId(null)}
        />
      </div>

      {/* лог у края экрана, не зоны */}
      <GameLog lines={game.log} open={logOpen} onToggle={() => setLogOpen(!logOpen)} />

      {/* модалки */}
      {game.phase === 'coin' && (
        <CoinFlip firstPlayer={game.firstPlayer} firstName={game.players[game.firstPlayer].name} />
      )}
      {game.phase === 'finished' && (
        <GameOverModal game={game} onRematch={() => dispatch({ type: 'restart', myName, opponentName: OPPONENT_NAME })} />
      )}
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
  side: Side
  active: boolean
  emote: { side: Side; text: string } | null
}

// ник + эмоция
function PlayerTag({ name, side, active, emote }: TagProps) {
  return (
    <div className={`player-tag tag-${side}${active ? ' tag-active' : ''}`}>
      <span className="player-dot" />
      <span>{name}</span>
      {emote?.side === side && <span className="emote-bubble">{emote.text}</span>}
    </div>
  )
}
