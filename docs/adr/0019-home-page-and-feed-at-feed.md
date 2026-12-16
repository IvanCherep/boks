# 0019: The front page is home; the feed moves to /feed

Date: 2026-12-16
Status: accepted. Amends 0009 (the shelf becomes the home page).

The redesign v130 (designers' archive `Boks-Reader-Design-v130`, 2026-12-16) gives the reader a home to start from. The owner asked for it to stay primitive: latest premieres, the current promo code, the classics, then the authors; no collections or selections yet. It ships in three releases: the reader first, then the author's визитка, then the author cabinet.

## Decisions

- **`/` is the home page; the feed is `/feed`.** The home shows the latest Series premieres (12, newest first), the promo of the moment (`bookPromos`, boks2027 until 2027-02-01), the classics' recordings and portraits, the authors the reader follows, and each author's own section of Series, in the order Studio gives the shelf. The feed itself is unchanged: one algorithmic stream, no picker (0009 still holds for it).
- **Four sections, the same everywhere: Лента, Поиск, Главная, Вы** (the owner's order). On a phone they are a bar at the bottom, on the cover of a bok too, and gone while reading (the reading bar takes the bottom). From 1024 px they are a column on the left that the reader can widen to show names (remembered per browser, `boks-sidebar-expanded`). Under an open panel the column stays drawn but cannot be used, so the page does not move. Each section is a real link (`/feed`, `/search`, `/`); You opens over the page. Boks Kids, Media and Афиша come later as more sections.
- **Pages of their own**: `/search` (authors, titles and lines of text), `/premieres` (all Series by week, newest first) `/authors` (living authors, then the classics) and `/authors/classics` (the classic poets by portrait, opened from search and from the home page's portraits; `/classics` stays their landing, «Говорят поэты»). They are the same reader as `/`, shown over the feed without a reload; Back and Forward move between them.
- **A Series piece asks: listen or read.** Listening plays the production as the shelf did; reading opens the bok's text in the feed at `/b/<slug>`. Both are ordinary reads of that bok (like, share, aftertaste).
- **Search is bounded on the server.** `search_boks(query, limit ≤ 30)` (migration `20261216120000`) matches the start of a title, the author, a title word, a word of the text, then any part of the text, among published boks only, with a short excerpt around a matched line; letters only, `ё` = `е`, punctuation and line breaks between words ignored. Authors come from the existing author search. The client never loads the catalogue.
- **Old addresses keep working.** `/?bok=…`, `/b/<slug>`, `/@handle`, `/a/<handle>`, `/r/<handle>`, `?s=` referral links, `?settings=…` open as before; a shared bok opens in the feed. `/series` opens the home page.
- **Analytics.** Reads opened from the home or premieres carry `entry: "series"`, those opened from search results `entry: "search"`, so algorithm comparisons exclude both. A journey's `landing` stays `home` for every page that is not a shared bok or `/series`, so after 2026-12-16 `home` means the home page (or a section page), no longer the feed.
