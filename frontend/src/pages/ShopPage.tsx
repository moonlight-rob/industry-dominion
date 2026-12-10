import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { ApiError } from '../api/client'
import { buyItem, equipItem, shopRequest, type ShopData, type ShopItem } from '../api/shop'
import { refreshNotifications } from '../hooks/useNotifications'

const kindTitle: Record<ShopItem['kind'], string> = {
  frame: 'Рамки аватара',
  back: 'Рубашки карт',
  emote: 'Эмоции',
}

const kindHint: Record<ShopItem['kind'], string> = {
  frame: 'Видны в профиле и в таблице лидеров.',
  back: 'Соперник видит их на ваших картах в руке и на колоде.',
  emote: 'Купленные эмоции сразу появляются в матче.',
}

export function ShopPage() {
  const [data, setData] = useState<ShopData | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  // Товар, который открыли крупно. null - окно закрыто.
  const [zoomed, setZoomed] = useState<ShopItem | null>(null)

  const load = useCallback(() => {
    shopRequest()
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Не получилось открыть магазин'))
  }, [])

  useEffect(load, [load])

  async function run(action: () => Promise<unknown>, okText: string) {
    setError('')
    setMessage('')
    try {
      await action()
      setMessage(okText)
      load()
      refreshNotifications()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не получилось')
    }
  }

  if (!data) {
    return (
      <main className="page">
        <h1 className="page-title">Магазин</h1>
        {error ? <p className="form-error">{error}</p> : <p className="panel-empty">Загружаем...</p>}
      </main>
    )
  }

  const kinds: ShopItem['kind'][] = ['frame', 'back', 'emote']

  return (
    <main className="page">
      <h1 className="page-title">Магазин</h1>

      <section className="panel">
        <h2>
          У вас <span className="coins">{data.coins}</span> монет
        </h2>
        <p className="muted">
          Монеты дают только за матчи, купить их нельзя. Карты не продаются, они доступны всем.
        </p>
        <p className="small">
          Победа / поражение: рейтинг {data.rewards.rank[0]} / {data.rewards.rank[1]}, обычный бой {data.rewards.casual[0]} /{' '}
          {data.rewards.casual[1]}, бот {data.rewards.bot[0]} / {data.rewards.bot[1]}. За поражение быстрее 4 ходов монет нет.
        </p>
        {message && <p className="form-ok">{message}</p>}
        {error && <p className="form-error">{error}</p>}
      </section>

      {kinds.map((kind) => (
        <section key={kind} className="panel">
          <h2>{kindTitle[kind]}</h2>
          <p className="muted small">{kindHint[kind]}</p>
          <br />
          <div className="shop-grid">
            {data.items
              .filter((item) => item.kind === kind)
              .map((item) => (
                <div key={item.id} className={item.equipped ? 'shop-item equipped' : 'shop-item'}>
                  <button className="shop-zoom" title="Посмотреть крупно" onClick={() => setZoomed(item)}>
                    <ItemPreview item={item} />
                  </button>
                  {/* У эмоции текст и так виден на превью, подпись не нужна. */}
                  {item.kind !== 'emote' && <b>{item.name}</b>}
                  {item.owned ? (
                    <ItemOwnedButton item={item} onEquip={(id, text) => run(() => equipItem(id), text)} />
                  ) : (
                    <button
                      className="btn btn-primary btn-small"
                      disabled={data.coins < item.price}
                      onClick={() => run(() => buyItem(item.id), `Куплено: ${item.name}`)}
                    >
                      Купить за {item.price}
                    </button>
                  )}
                </div>
              ))}
          </div>
        </section>
      ))}

      {zoomed && <ZoomedItem item={zoomed} onClose={() => setZoomed(null)} />}
    </main>
  )
}

// Окно с товаром крупно. Закрывается крестиком, кликом мимо окна или клавишей Esc.
function ZoomedItem({ item, onClose }: { item: ShopItem; onClose: () => void }) {
  const { user } = useAuth()

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Рамку показываем на своей букве, чтобы было понятно, как это будет выглядеть.
  const letter = user?.username.charAt(0).toUpperCase() ?? 'A'

  return (
    <div className="overlay" onClick={onClose}>
      {/* Клик внутри окна не должен его закрывать. */}
      <div className="panel shop-zoom-box" onClick={(event) => event.stopPropagation()}>
        <button className="shop-zoom-close" aria-label="Закрыть" onClick={onClose}>
          X
        </button>
        {item.kind === 'frame' && <div className={`avatar shop-zoom-avatar frame-${item.value}`}>{letter}</div>}
        {item.kind === 'back' && <div className={`card-back shop-zoom-back back-${item.value}`} />}
        {item.kind === 'emote' && <span className="emote-preview shop-zoom-emote">{item.value}</span>}
        {item.kind !== 'emote' && <h2>{item.name}</h2>}
        <p className="muted small">{kindHint[item.kind]}</p>
        <p>{item.owned ? 'Уже куплено' : `Цена: ${item.price} монет`}</p>
      </div>
    </div>
  )
}

// Как выглядит товар: кружок с рамкой, рубашка или текст эмоции.
function ItemPreview({ item }: { item: ShopItem }) {
  if (item.kind === 'frame') return <div className={`avatar avatar-small frame-${item.value}`}>A</div>
  if (item.kind === 'back') return <div className={`card-back shop-back back-${item.value}`} />
  return <span className="emote-preview">{item.value}</span>
}

type OwnedProps = {
  item: ShopItem
  onEquip: (id: string, text: string) => void
}

// Купленное: рамку и рубашку можно надеть или снять, эмоции работают сами.
function ItemOwnedButton({ item, onEquip }: OwnedProps) {
  if (item.kind === 'emote') return <span className="badge ready">Куплено</span>
  const offId = item.kind === 'frame' ? 'frame-none' : 'back-default'
  if (item.equipped) {
    return (
      <button className="btn btn-ghost btn-small" onClick={() => onEquip(offId, 'Снято')}>
        Снять
      </button>
    )
  }
  return (
    <button className="btn btn-dark btn-small" onClick={() => onEquip(item.id, `Надето: ${item.name}`)}>
      Надеть
    </button>
  )
}
