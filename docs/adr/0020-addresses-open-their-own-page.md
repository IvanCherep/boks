# 0020: An address opens its own page, with nothing in between

Date: 2026-12-19
Status: accepted. Amends 0019 (how the old addresses are opened).

`/@handle`, `/r/<handle>` and `/b/<slug>` were small pages that sent the browser on to `/?author=…`, `/?reader=…` and `/?bok=…`. A person saw "Opening…", then the home page or another bok, and only then what they had asked for; Back from an author's books went the same way. Measured frame by frame before the change: about 1.5 s of other pages before an author's page, and 0.6 s of somebody else's bok before a shared one.

## Decisions

- **The route renders the reader with its `arrival`** (`lib/boks/reader-arrival.ts`): an author's page, a reader's page or a bok on its way is there from the server's HTML. `/?author=`, `/?reader=`, `/?bok=`, `/?settings=notifications` and `/?cabinet=me` give the same arrival, so links already sent open as directly.
- **A bok on its way has its own screen.** `onTheWay` in `reader-feed.tsx` holds the loading screen where the bok will be, instead of the feed's current bok. Nothing under it is counted as shown or read. Every way the request can end must clear it.
- **One tree.** The reader returns the same elements whether or not the feed has arrived, so a page opened over it is not rebuilt when it does.
- **Nobody is a guest until the account is known.** You, Follow and the author cabinet wait for the answer in place; they do not draw the guest's version first.
- **History.** A bok's entry carries `bokId`, so Back opens that bok even after a reload. An author's page opened inside the app keeps its entry through a reload; one landed on from outside is marked `landed`.
- **Statistics do not change.** A visit to `/b/<slug>` is described by the address it used to be sent to (`sharedBokTarget`), so `shared_bok`, the referrer, utm tags and tracked links are recorded as before.

## Consequences

What is drawn on arrival must render the same on the server and in the browser: no `sessionStorage`, `document` or portals in the first render. The curtain's "already open" state is set by a script before first paint (`stageOpenBootScript`).

Amended 2026-12-20: under an author's page the address opened, the home page reads its shelf but is not drawn (`homeWaits` in `reader-feed.tsx`, `waiting` in `home-surface.tsx`). Its covers were 1.5 to 1.8 MB nobody saw. It is drawn when the author's page, and what was opened from it, closes, and from then on it stays, with its place. The shelf of books reads the author's page ahead (`lib/boks/author-books/warm-author-page.ts`), so the way back starts with its files in the cache. The curtain has its own red under the velvet's picture, so the portrait is never seen before it.
