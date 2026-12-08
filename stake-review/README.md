# Досье для Stake Engine

## Первая подача Golden Must

Из корня проекта установите зависимости основной игры и запустите следующие команды с Node.js 24.

```powershell
npm.cmd ci --prefix stake-review/golden-must
npm.cmd --prefix stake-review/golden-must run build
npm.cmd --prefix stake-review/golden-must run prepare:math
npm.cmd --prefix stake-review/golden-must run check:front
```

Команда подготовки математики читает локальные сжатые книги, сверяет каждую строку с таблицей весов и формирует каталог из девяти файлов. Для нового клона сначала получите исходные книги той же версии или восстановите их командами `npm run stake:publish` и `npm run stake:compress`. Браузерная проверка использует установленный Edge и тестовые ответы RGS.

В папке [golden-must/for-review](./golden-must/for-review) подготовлены:

- `front/` для Files → Front end. В корне этой папки находится `index.html`.
- `upload-math/` для Files → Math. Загрузите содержимое этого каталога.
- `tile-3x4.jpg` и `cover-16x9.jpg` для Media.
- `icon-512.png` — дополнительная квадратная иконка; `promo-cover-16x9.jpg` — рекламный баннер с названием. Основная широкая обложка не содержит текста.
- `promo-blurb.en.md` содержит готовые поля карточки, описание на английском и social-вариант. Исходники новой графики и промпты сохранены в `golden-must/media-source/`; размеры экспортирует `prepare-media.mjs` при сборке.
- `promo-blurb.en.md`, `rules.en.md` и `reviewer-rounds.en.md` для описания, сверки правил и проверки повторов.

В Studio опубликуйте тестовую пару версий, проверьте критические тесты математики и доступный шаблон ставок. В Play проверьте четыре режима, восстановление после потери сети, мобильный экран и social mode. Проверьте replay с реальными ID игры и версии. Перед Review владелец подтверждает права на материалы, условия и выбранную дистрибуцию.

Пакет второй игры хранится в [mad-dj](./mad-dj). До выхода первого тайтла Studio допускает одну открытую заявку.
