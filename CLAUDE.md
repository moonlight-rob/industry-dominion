# Industry Dominion

Онлайн-карточная игра 1 на 1 в индустриальном (стимпанк/дизельпанк) сеттинге + сайт вокруг неё: аккаунты, профиль, друзья, лобби, лидерборд, история матчей, магазин/инвентарь косметики.
Механика игры основана на настольных «Карточных войнах» — **механику используем, но названия, тексты карт и арт должны быть своими** (см. `docs/GAME_RULES.md`).

Прод: `card-game.white-blue.uk`. Язык интерфейса и комментариев — русский.

## Структура

```
backend/              FastAPI + SQLAlchemy 2 + Postgres (один файл main.py)
frontend/             Vite 8 + React 19 + TS 6 + react-router 7, SPA
  src/main.tsx        точка входа: BrowserRouter + AuthProvider + SettingsProvider
  src/App.tsx         все маршруты; закрытые страницы обёрнуты в ProtectedRoute + Layout
  src/api/            client.ts (fetch + токен + ApiError), auth.ts (login/register/me)
  src/context/        AuthContext (кто вошёл), SettingsContext (настройки клиента в localStorage)
  src/components/     Header, Layout, ProtectedRoute, Avatar, play/* (части страницы "Играть")
  src/pages/          по файлу на страницу
  src/mocks/data.ts   моки (лидеры, история, лобби, друзья), пока нет API
  src/styles/         tokens.css (цвета/шрифты), global.css (все стили, обычные классы)
  src/tests/          Vitest + Testing Library
  groupchat.html      старый прототип чата на Socket.IO, в сборку не входит, только референс
  nginx.conf          nginx в контейнере фронта: /api/ на backend:8000, остальное на index.html
compose.yaml          прод-стек: db, backend, frontend (порт 127.0.0.1:8080)
compose.dev.yaml      только локально: открывает порт бэкенда 8000 для npm run dev
deploy/               nginx на хосте (проксирует на 127.0.0.1:8080), server-setup.sh (генерит .env)
docs/                 GAME_RULES.md, GAME_TABLE_SPEC.md, REACT_GUIDE.md (для новичков)
claude-notes/         рабочая папка: вопросы, планы, задачи (tasks/), макеты стилей
Game-table.jpg        макет игрового стола
```

## Бэкенд (backend/main.py)

- `POST /api/register` `{username(3-32), email, password(8-128)}` -> `{token, username}`; 409 если занято.
- `POST /api/login` `{login (логин или email), password}` -> `{token, username}`; 401 при ошибке.
- `GET /api/me` (header `Authorization: Bearer <jwt>`) -> `{username, email}`.
- Пароли - argon2, JWT HS256 на 7 дней, `sub` = user.id. Таблицы создаются `create_all` при старте (миграций нет).
- `python-socketio` есть в requirements, но не подключён. Игровой логики на сервере пока нет.
- Env: `DATABASE_URL`, `JWT_SECRET` (в compose берутся из `.env`: `DB_PASSWORD`, `JWT_SECRET`).

## Фронтенд - текущее состояние

- С бэкендом связаны только вход/регистрация/`/api/me`. Остальное на моках из `src/mocks/data.ts`.
- Токен в `localStorage['dominion_token']`, настройки - `dominion_settings`, вид профиля - `dominion_profile`.
- `/game` - заглушка, игровой стол делается по `docs/GAME_TABLE_SPEC.md`.
- Форма входа - базовая; доработка отдана новичку (`claude-notes/tasks/auth-form.md`).
- Фронт одновременно сдаётся как лаба (`claude-notes/07-lab4-plan.md`), поэтому страницы сайта адаптивные.

## Команды

```bash
# весь стек как на проде (нужен .env с DB_PASSWORD и JWT_SECRET)
docker compose up -d --build                                   # сайт на http://127.0.0.1:8080

# разработка с живой перезагрузкой
docker compose -f compose.yaml -f compose.dev.yaml up -d db backend
cd frontend && npm ci && npm run dev                           # http://localhost:5173, /api проксируется на :8000

npm test           # vitest run
npm run lint       # oxlint
npm run build      # tsc -b && vite build -> dist/
```

## Деплой

Push в `main` → GitHub Actions (`.github/workflows/deploy.yml`) по SSH: `cd /opt/industry-dominion && git pull && docker compose up -d --build`. То есть **всё, что попало в main, сразу уходит в прод**. Работаем в feature-ветках, в main — через PR.

## Соглашения

- Фичи — в ветках `feature/*`, PR в `main`.
- Не коммитить `.env`, секреты, `node_modules`.
- Тексты UI на русском, стиль «индустриальный терминал» (позывной, оператор, терминал и т.п.) — но без перегиба в ущерб понятности.
- Игровые правила — единственный источник правды `docs/GAME_RULES.md`. Если в коде/макете расхождение с правилами — сначала уточнить, потом менять.
- Открытые вопросы к владельцу проекта копятся в `claude-notes/QUESTIONS.md`.

## Как писать код (команда — новички в React, код защищается на лабе)

- Читаемость важнее краткости: простые конструкции, маленькие компоненты, понятные имена.
- Комментарии короткие, на русском, как будто объясняешь другу: `// если токена нет, отправляем на вход`. Без формальных doc-блоков.
- В комментариях только символы, которые обычно набирают в чате: обычный дефис `-`, прямые кавычки `"`, три точки `...`. Нельзя: длинное тире, «ёлочки», стрелки, символ многоточия, `≥ ≤ ×`, маркеры-точки, декоративные эмодзи.
- Дизайн — стиль A «Чертёжное бюро» (`claude-notes/06-style-proposal.md`, макет `claude-notes/style-mockups/index.html`).
