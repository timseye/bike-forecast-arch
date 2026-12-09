# Шпаргалка для устной защиты (5–7 минут)

Привязка к твоей магистерской диссертации (**Bike Availability Forecast — Dublin Bikes**) — это огромный плюс: ты защищаешь не выдуманный учебный пример, а реальный фронтенд-прототип своего диплома.

---

## Сценарий выступления (5–6 минут)

### 1. Вступление (30 сек)
> «Я спроектировал модульную фронтенд-архитектуру для аналитического SPA **Bike Availability Forecast** — это прототип интерфейса моей магистерской диссертации по прогнозированию доступности велосипедов на станциях Dublin Bikes на горизонтах +15, +30 и +60 минут. Стек: **React + TypeScript + Vite + Redux Toolkit**.»

### 2. Архитектура и модульность (1.5 мин)
Открой `docs/ARCHITECTURE.md` и структуру `src/`:
- **Feature-Based Architecture**: 4 полностью изолированных модуля в `src/features/`:
  1. `stations` — таблица станций, переключение горизонтов (`Now / +15m / +30m / +60m`) и моделей (`catboost-v1` vs `persistence-v1`), инспектор станции с графиком **History → Forecast**;
  2. `analytics` — KPI сети, сравнение ошибок MAE по горизонтам и живая диаграмма качества/рисков;
  3. `notifications` — лента алертов, тосты, управление часами **Archive Replay (`as_of`)** и симуляция сбоев API;
  4. `auth` — профиль оператора и настройка порога риска пустой станции `τ`.
- **Ноль горизонтальных связей**: фичи не импортируют друг друга напрямую, наружу торчит только `index.ts`.
- **Container / Presenter** (покажи `StationsContainer.tsx` и `StationsView.tsx`):
  - `Container` ходит в Redux, запускает `useDebounce` и `fetchStations`.
  - `View` — чистый компонент без импортов Redux и API, всё приходит через `props`.
- **Слой данных (`src/services/apiClient.ts`)**: повторяет реальный REST-контракт диссертации (`GET /api/stations`, `GET /api/stations/{id}/history`, `quality_status`, `input_age_minutes`). При подключении Go-бэкенда меняется только этот файл.

### 3. Живое демо (2 мин)
1. **Stations**: переключи горизонт (`Now` → `+30m` → `+60m`) и модель (`catboost-v1` / `persistence-v1`). Покажи, что `stale` (Leinster Street South, 24m) и `closed` (Smithfield North) явно отделены и не превращаются в `0 bikes`. Кликни станцию — покажи сплошную историю и пунктирный прогноз.
2. **Связь независимых модулей**: обрати внимание на всплывающий тост при синхронизации прогнозов — его сгенерировал `listenerMiddleware` без импорта `notifications` в `stations`. Зайди в **Analytics** — диаграмма и KPI пересчитались сами.
3. **Асинхронные ошибки (`loading → error → retry`)**: нажми **API Fault: OFF → ON** в шапке → нажми **Sync** → покажи красный `StateBanner` с HTTP 503 и error-тост → выключи Fault → нажми **Retry** → данные восстановились.
4. **Порог `τ` (Account)**: поменяй порог пустой станции `τ` с `2` на `5` → вернись в **Stations** → больше станций подсветилось как `empty risk`.

### 4. Сравнение архитектур и масштабирование (1.5 мин)
- **Почему Redux Toolkit, а не Context API?** Context перерендеривает всех подписчиков при каждом апдейте и не имеет middleware для кросс-модульных событий и централизованной обработки ошибок. RTK даёт `useAppSelector`, мемоизацию (`createSelector`), `createAsyncThunk` и `listenerMiddleware`.
- **Почему React + RTK, а не Angular + DI?** Angular силён строгим DI для огромных команд, но для исследовательского аналитического SPA с картой MapLibre стек React + Vite + RTK даёт минимальный бандл (~94 kB gzip), сборку за 2 секунды и чистую модель функциональных Presenters.
- **Что улучшать при росте?** `React.lazy` + `combineSlices` для code-splitting, **RTK Query** для автокэширования и 5-минутного поллинга Go API, `createEntityAdapter` для 100+ станций на карте MapLibre и ESLint `no-restricted-imports` для автоматического контроля границ.

---

## Быстрые ответы на вопросы препода

1. **«Как модули общаются, если им запрещено импортировать друг друга?»**
   Через `listenerMiddleware` в `src/app/listenerMiddleware.ts` (слушает `fetchStations.fulfilled`, `auth/*`, `isRejected` и пушит алерты в `notifications`) и через подписку на общий Redux store (`analytics` читает `state.stations.items`).
2. **«Зачем `createSelector` и `useDebounce`?»**
   `useDebounce` не спамит стор на каждое нажатие клавиши в поиске; `createSelector` мемоизирует фильтрацию станций, чтобы обновления уведомлений или профиля не вызывали лишний пересчёт таблицы.
3. **«Как это потом переедет в реальный диплом с Go и MapLibre?»**
   `apiClient.ts` переключается на реальный `fetch` к Go API (`:8080`), а внутри `features/stations` рядом с таблицей добавляется MapLibre-карта — остальная архитектура (`analytics`, `notifications`, `auth`, `store`) остаётся без изменений.
