# 0021: A linked bok comes with its page

Date: 2026-12-19
Status: accepted. Extends 0020.

After 0020 a shared link opened the right bok, but only after 1.2-1.4 s of the loading screen: the browser asked for the bok last, behind the session, the feed, the likes and the account. The server already read the same bok for the link's preview.

## Decisions

- **`BokArrival` reads the bok on the server** (`lib/boks/arrival-story.ts`: the published row, the public totals, the music credit) and the reader draws it in the HTML, cover and text. It is the first in the reader's sequence; the feed joins behind it.
- **The server's answer is an improvement, never a condition.** One bounded try; without it the browser loads the bok as before and says so when there is none.
- **Nothing personal is guessed.** The reader's own like and the current totals come once the account is known; a like waits for that. Events wait for the feed's answer, which names the experiment, so statistics are recorded as before.
- **A place taken before the scripts are here is kept.** Scrolling works on the plain HTML; the reader does not jump back to the cover.
- **`?line=` still waits.** A line a reader sent opens as their letter, so the bok stays under the loading screen until the letter is there.
