import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { GameTable } from '../components/game/GameTable'

// стол 1280x963, на широком экране фон тянется по бокам, потом scale под окно
const CORE_WIDTH = 1280
const MAX_WIDTH = 2560
const STAGE_HEIGHT = 963

export function GamePage() {
  const boxRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [stageWidth, setStageWidth] = useState(CORE_WIDTH)

  // ширина сцены, потом масштаб
  useEffect(() => {
    function fit() {
      const box = boxRef.current
      if (!box || box.clientHeight === 0) return
      // ширина сцены при высоте во всё окно
      const widthAtFullHeight = box.clientWidth / (box.clientHeight / STAGE_HEIGHT)
      const width = Math.min(MAX_WIDTH, Math.max(CORE_WIDTH, widthAtFullHeight))
      setStageWidth(width)
      setScale(Math.min(box.clientWidth / width, box.clientHeight / STAGE_HEIGHT))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  return (
    <main className="game-page">
      {/* на телефоне не играем, заглушка */}
      <section className="panel panel-empty game-mobile-stub">
        <h2>Откройте игру на компьютере</h2>
        <p>Игровой стол рассчитан на широкий экран. Остальные разделы сайта работают и с телефона.</p>
        <br />
        <Link to="/play" className="btn btn-primary">
          Вернуться в лобби
        </Link>
      </section>

      <div className="game-stage-box" ref={boxRef}>
        <div
          className="game-stage"
          style={{ width: stageWidth, height: STAGE_HEIGHT, transform: `scale(${scale})` }}
        >
          <GameTable />
        </div>
      </div>
    </main>
  )
}
