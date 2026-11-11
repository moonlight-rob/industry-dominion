# Industry Dominion

Онлайн-карточная игра 1×1 в индустриальном (стимпанк/дизельпанк) сеттинге + сайт вокруг неё: аккаунты, профиль, друзья, лобби, лидерборд, история матчей, магазин/инвентарь косметики.
Механика игры основана на настольных «Карточных войнах» — **механику используем, но названия, тексты карт и арт должны быть своими** (см. `docs/GAME_RULES.md`).

Прод: `card-game.white-blue.uk`. Язык интерфейса и комментариев — русский.

## Структура

```
backend/            FastAPI + SQLAlchemy 2 + Postgres (один файл main.py)
frontend/           Vite 8 + React 19 + TS 6 (шаблон, пока не используется) + ванильный HTML-прототип
  lobby.html        ← основной клиент сейчас: все экраны сайта, CSS из style.css, JS инлайном
  style.css         стили lobby.html
  index.html, src/  дефолтный шаблон Vite/React (App.tsx = счётчик), реальной логики нет
  groupchat.html    прототип чат-виджета на Socket.IO (ходит на localhost:3000, сервера нет)
  script.js, app.js, groupchatoteblana.html, Buggedchat.css — устаревшие/черновые, ни к чему не подключены
  nginx.conf        nginx в контейнере фронта: /api/ → backend:8000, / → lobby.html
portalchat.html     ещё один черновой прототип портала (в корне, не используется)
deploy/             nginx на хосте (проксирует на 127.0.0.1:8080), server-setup.sh (генерит .env)
docs/               GAME_RULES.md, GAME_TABLE_SPEC.md; CODE_STYLE.md и GIT_RULES.md пока пустые
claude-notes/       рабочая папка Claude: вопросы, анализ, списки правок (не продуктовая документация)
Game-table.jpg      макет игрового стола (референс для game-экрана)
adv_time_rules.pdf  исходные правила настольной игры
```

## Бэкенд (backend/main.py)

- `POST /api/register` `{username(3–32), email, password(8–128)}` → `{token, username}`; 409 если занято.
- `POST /api/login` `{login (логин или email), password}` → `{token, username}`; 401 при ошибке.
- `GET /api/me` (header `Authorization: Bearer <jwt>`) → `{username, email}`.
- Пароли — argon2, JWT HS256 на 7 дней, `sub` = user.id. Таблицы создаются `create_all` при старте (миграций нет).
- `python-socketio` есть в requirements, но не подключён. Игровой логики на сервере пока нет.
- Env: `DATABASE_URL`, `JWT_SECRET` (в compose берутся из `.env`: `DB_PASSWORD`, `JWT_SECRET`).

## Фронтенд — текущее состояние

- Реальный клиент — `frontend/lobby.html`: экраны переключаются `switchScreen(id)` через класс `.hidden`; состояние в `appState`, сохраняется в `localStorage['dominion_state']`, токен — `localStorage['dominion_token']`.
- С бэкендом связаны только вход/регистрация. Всё остальное (профиль, друзья, лобби, лидеры, история) — мок-данные.
- Кнопка «Начать бой» ведёт на `game.html`, **которого не существует**.
- В сборку Vite входят только `index.html` и `lobby.html` (`vite.config.ts → rollupOptions.input`). Новые HTML-страницы нужно добавлять туда же (или перейти на SPA).
- План: перевести клиент на React + TS (каркас уже стоит). Подробный список правок — `claude-notes/05-existing-pages-fixes.md`.

## Команды

```bash
# весь стек локально (нужен .env с DB_PASSWORD и JWT_SECRET)
docker compose up -d --build          # фронт на http://127.0.0.1:8080

# фронт отдельно
cd frontend && npm ci
npm run dev        # Vite dev server (прокси /api пока не настроен в vite.config.ts)
npm run build      # tsc -b && vite build → dist/
npm run lint       # oxlint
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
