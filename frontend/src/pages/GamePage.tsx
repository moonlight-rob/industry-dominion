import { Link } from 'react-router-dom'

// Заглушка игрового стола. Сам стол делаем следующим этапом по docs/GAME_TABLE_SPEC.md
export function GamePage() {
  return (
    <main className="page">
      <section className="panel panel-empty">
        <h2>Игровой стол в разработке</h2>
        <p>Бой начался бы здесь. Стол появится на следующем этапе.</p>
        <br />
        <Link to="/play" className="btn btn-primary">
          Вернуться в лобби
        </Link>
      </section>
    </main>
  )
}
