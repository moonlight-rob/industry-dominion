# Фронтенд

```bash
npm ci          # поставить зависимости
npm run dev     # запустить на http://localhost:5173
npm test        # тесты
npm run lint    # проверка кода
npm run build   # собрать в dist/
```

Папки в `src`:

- `pages` - страницы сайта
- `components` - куски страниц, в `components/game` всё про игровой стол
- `game` - типы данных игры и описания карт (сами правила считает сервер)
- `context` - кто вошёл и настройки
- `api` - запросы к серверу
- `styles` - стили
- `tests` - тесты
