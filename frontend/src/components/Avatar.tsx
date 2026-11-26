// Кругляш с первой буквой ника. Рамку выбирают в профиле.

type Props = {
  name: string
  frame?: string
  small?: boolean
}

export function Avatar({ name, frame = 'none', small = false }: Props) {
  const classes = ['avatar', `frame-${frame}`]
  if (small) classes.push('avatar-small')

  return <div className={classes.join(' ')}>{name.charAt(0).toUpperCase()}</div>
}
