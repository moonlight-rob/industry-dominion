import type { SyntheticEvent } from 'react'

// картинка карты: сначала ищем новую <id>.jpg, нет - старую <id>.webp, нет и её - прячем
// чтобы поменять картинку, достаточно положить файл в public/cards/
export function CardArtImage({ cardId, className }: { cardId: string; className?: string }) {
  function onError(event: SyntheticEvent<HTMLImageElement>) {
    const image = event.currentTarget
    if (image.src.endsWith('.jpg')) {
      image.src = `/cards/${cardId}.webp`
    } else {
      image.style.visibility = 'hidden'
    }
  }

  return <img className={className} src={`/cards/${cardId}.jpg`} alt="" loading="lazy" draggable={false} onError={onError} />
}
