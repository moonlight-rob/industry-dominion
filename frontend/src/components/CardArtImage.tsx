import type { SyntheticEvent } from 'react'

// картинка карты: сначала ищем новую <id>.jpg, нет - старую <id>.webp, нет и её - прячем
// чтобы поменять картинку, достаточно положить файл в public/cards/
// ART_VERSION - чтобы браузер не брал старую картинку из кеша. поменяли картинки - увеличили число
const ART_VERSION = 2

export function CardArtImage({ cardId, className }: { cardId: string; className?: string }) {
  function onError(event: SyntheticEvent<HTMLImageElement>) {
    const image = event.currentTarget
    if (image.src.includes('.jpg')) {
      image.src = `/cards/${cardId}.webp?v=${ART_VERSION}`
    } else {
      image.style.visibility = 'hidden'
    }
  }

  return <img className={className} src={`/cards/${cardId}.jpg?v=${ART_VERSION}`} alt="" loading="lazy" draggable={false} onError={onError} />
}
