# Industry Dominion

Карточная игра 1 на 1 в стиле стимпанк и сайт вокруг неё: регистрация, профиль, лобби, лидеры, история матчей.

Можно играть по сети: рейтинговый и обычный подбор, своё лобби, приглашения друзьям, бой с ботом, просмотр чужих матчей. Правила считает сервер.

## Из чего сделано

- фронтенд: React + TypeScript, сборка Vite, роутинг react-router (папка `frontend`)
- бэкенд: FastAPI + Postgres, игра по websocket (папка `backend`, тесты правил: `python -m pytest`)
- всё запускается через Docker Compose

## Как запустить

Нужен файл `.env` в корне (пример в `.env.example`).

```bash
docker compose up -d --build
```

Сайт откроется на http://127.0.0.1:8080

Для разработки удобнее так:

```bash
docker compose -f compose.yaml -f compose.dev.yaml up -d db backend
cd frontend
npm ci
npm run dev
```

Тогда сайт будет на http://localhost:5173 и сам обновляется при изменениях.
