import { avatarUrl } from '../api/users'

// Аватар: загруженная картинка или первая буква ника. Рамка покупается в магазине.

type Props = {
  name: string
  frame?: string
  // 0 или нет - картинки нет, рисуем букву
  avatarVersion?: number
  small?: boolean
}

export function Avatar({ name, frame = 'none', avatarVersion = 0, small = false }: Props) {
  const classes = ['avatar', `frame-${frame}`]
  if (small) classes.push('avatar-small')

  return (
    <div className={classes.join(' ')}>
      {avatarVersion > 0 ? <img src={avatarUrl(name, avatarVersion)} alt={`Аватар ${name}`} /> : name.charAt(0).toUpperCase()}
    </div>
  )
}
