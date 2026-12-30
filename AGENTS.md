# AGENTS.md — сайт ЗИПТОП (zipinsk.ru)

## Проект

**ЗИПТОП** — сайт экосистемы запчастей и ремонта бытовой техники: каталог (`/`), взрыв-схемы (`/scheme/`), AI-подбор (`/ai/`), экосистема (`/ecosystem/`), партнёрам (`/partner/`), вызов мастера (`/master/`), контакты (`/contacts/`) и CRM (`/crm/`).

Пока это статический шаблон интерфейса. Интеграции с БД, авторизацией и внешними сервисами добавляются после согласования требований. Не выдавать демо-данные за реальные.

## Стек

- **Astro 5** — статическая сборка и маршрутизация.
- **TypeScript** — типизация компонентов и клиентского кода.
- **Tailwind CSS** — стили и дизайн-система.
- **Beget VPS** — статический сайт в корне https://zipinsk.ru/. Каталог /каталог/ публикуется отдельно из market.

## CI/CD

Проверить изменения через `npm run check` и `npm run build:prod`. Отправить в main с `git push --force-with-lease origin main`. Публикация только через GitHub Actions (.github/workflows/deploy.yml). После публикации проверить главную страницу и меню.

Ключ BEGET_ZIPTOP_KEY разрешает только приём архива статического сайта на VPS через /opt/ziptop/receive site. Публичный ключ сервера закреплён в .github/beget_known_hosts. Не коммитить секреты.

## Backend: Yandex Cloud Functions

Добавлять backend-код в `functions/<function-name>/`. Каждая функция должна собираться и публиковаться независимо: `index.mjs` экспортирует `handler`, рядом находится собственный `package.json`, а в архив не попадают frontend CRM и секреты.

1. Один раз создать функцию (имя — строчные латинские буквы, цифры и дефисы):

   ```bash
   yc serverless function create --name ziptop-crm-api --folder-id <folder-id>
   ```

2. Собрать чистый production-архив из директории функции. Зависимости устанавливать во временную папку; исключать `.env`, тесты, sourcemap-файлы и `node_modules/.cache`.

3. Опубликовать новую версию с явными runtime, handler, памятью и timeout:

   ```bash
   yc serverless function version create \
     --function-name ziptop-crm-api \
     --runtime nodejs22 \
     --entrypoint index.handler \
     --memory 256m \
     --execution-timeout 30s \
     --source-path ./function.zip \
     --service-account-id <runtime-service-account-id>
   ```

4. Проверить публикацию: `yc serverless function version list --function-name ziptop-crm-api`. HTTP API gateway или invoke URL добавлять только после определения API-контракта и модели доступа.

### Безопасность функций и CI

- Разделять service account для **деплоя** и для **runtime**. Runtime-аккаунту выдавать только права на вызываемые им сервисы (например, `storage.viewer` или `storage.uploader` для bucket).
- GitHub-аккаунту деплоя нужны `functions.admin` или эквивалентные минимальные права для создания версий. Текущий `zipstop-sa` настроен только для загрузки статического сайта; не использовать его для публикации функций без отдельного IAM-изменения.
- JSON-ключи и параметры окружения хранить в GitHub Actions secrets. Пароли БД, API-ключи и JWT-секреты не помещать в environment variables функции: использовать Yandex Lockbox или другое хранилище секретов и выдавать runtime-аккаунту только read-доступ.
- Frontend и backend публиковать разными GitHub Actions jobs. Изменение CRM-интерфейса не должно создавать версию функции. Изменение функции должно запускать её тесты, собирать чистый ZIP, публиковать его и выполнять health check.
- IDs функций, cloud/folder IDs, service-account IDs и публичные invoke-права хранить в deployment-конфигурации или GitHub variables, а не в исходном коде. Не делать CRM-функции публичными по умолчанию.

## Разработка

- Dev-сервер: `astro dev --background`; управление: `astro dev status`, `astro dev logs`, `astro dev stop`.
- Перед публикацией запустить `npm run check` и `npm run build:prod`.
- Поддерживать семантическую разметку, keyboard navigation, focus-состояния и контраст.
