import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <main className="page">
      <section className="panel panel-empty">
        <h2>404 - такого цеха нет</h2>
        <p>Похоже, ссылка устарела или в адресе опечатка.</p>
        <br />
        <Link to="/" className="btn btn-primary">
          На главную
        </Link>
      </section>
    </main>
  )
}
