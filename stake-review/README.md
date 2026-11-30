# Досье для Stake Engine

Две игры к отправке: **Golden Must / «Козырной ус»** (`golden-must`) и **Mad DJ / «Безумный диджей»** (`mad-dj`).

Пока первая игра не в лайве, Studio принимает на Review только одну заявку. Сначала Golden Must, потом Mad DJ.

**Главная инструкция — куда и как отправлять игру:** [KAK-OTPRAVIT-NA-STAKE.md](./KAK-OTPRAVIT-NA-STAKE.md)

**Чеклисты:** [golden-must/not-ready.md](./golden-must/not-ready.md), [mad-dj/not-ready.md](./mad-dj/not-ready.md)

Stake фиксирует версию математики и фронта. После одобрения менять механики и книги нельзя. Review — только на финальной связке.

## Что заливать в Studio

- **Math:** `golden-must/for-review/math/` — `index.json`, 4× CSV, 4× `books_*.jsonl.zst` (см. `math/UPLOAD-MATH.md`). Сжатые книги **не** хранятся в git (лимит 100 MB); собери локально: `npm run stake:compress`.
- **Тексты и арт:** `studio-note.en.md`, `promo-blurb.en.md`, `rules.en.md`, `tile-3x4.jpg`, `reviewer-rounds.en.md`.
- **Front end:** статическая папка с `index.html` (см. инструкцию §3).

Весь репозиторий P.I.D.R. целиком не отправляется.

Демо на нашем кошельке: https://pidr-1-01.vercel.app/slots/play?game=golden-must&mode=demo — это не Stake RGS.
