# 0018: A reader has a profile; comments are signed with a name

Date: 2026-12-02
Status: accepted. Amends 0005 for people (a bok's byline is unchanged).

ADR 0005 made the `@handle` the only public identity of a person: a comment said `@ivan_k`. The founder decided boks readers should meet each other as people. Every account now has a **reader profile**: first name, last name, the place they live (a city, a village, a region, as they write it), optional literary interests, and an avatar. A comment is signed "Имя Фамилия" (first name first, as poets sign) with the avatar, and both lead to the reader's page (`/r/<handle>`, opened over the reader).

## Decisions

- **Name and place are required to comment, not to read.** Accounts created after migration `20261202160000` fill the profile in right after signing up (`user_profiles.reader_profile_required`, a column whose default flipped to true after existing rows took false). Older accounts are invited: one card once per device, a dot on You, a card on the You page, and the composer, which asks for the name instead of the text. `create_bok_comment` refuses an incomplete profile with hint `reader_profile_incomplete`.
- **An author's name comes from their author page** (`author_spaces.name`), never typed twice; the place is asked of them like of everyone (a profile is complete only with a place). Only authors may show their page photo, and only when the page is public; everyone else picks a house avatar or keeps initials. The reader profile never writes to the author page.
- **Readers do not upload pictures, and the pictures are not free for all.** Avatars, backgrounds, frames and name icons are items (`reader_items`, seeded from the Boks Pass catalogue v47 with each item's pass id, level and track). Most are pass rewards and many premium, so an account wears only what it holds: a row in `reader_item_grants` (written by the pass, or by the team through `grant_reader_item` / `revoke_reader_item`), or an item of tier `starter`, which nothing is today. Ownership is checked when saving and again on every read, so an item taken back leaves the page and the comments at once while the reader's choice is kept for if it returns. The form shows the locked items too, dimmed, with how each is earned (level, free or paid track, team gift). Without items a reader has initials and the house background (drawn in CSS, belonging to no pass). An author also may wear their public page photo, which is what they show unless they choose a held avatar or initials (`initials`, stored on purpose). `components/boks/reader-profile/catalog.ts` draws the avatars and backgrounds and is kept equal to the database's list by a test; frames and name icons are catalogued for the pass but not drawn yet.
- **Likes and follows are public on the page, without a switch.** The founder decided against hiding them: a reader's page shows what they liked (newest 48 published boks) and whom they read (published author and editorial pages they follow, as a page or, from older follows, as an account; newest 48, one entry per page). The form says so before saving. Before this, likes were never attributed publicly; an account that never fills the profile in still shows nothing but its `@handle`.
- **Two cabinets for an author.** The reader's cabinet (this page, comments, likes, follows) and the author's cabinet (`/author`) are different places. On You an author sees both side by side, plainly named; a reader without an author page sees the reader's cabinet on top and the author's cabinet as an entry further down.
- **One resolver.** `boks_reader_identities` (a view, never granted) resolves the name, avatar and completeness once; the context, comments and the page all read it. The `@handle` stays the unique address and is still shown on the page.
- Reader pages are not indexed and their link previews name boks, not the person.

## Consequences

- `get_bok_comments` and `create_bok_comment` return `visitorDisplayName`, `visitorAvatar`, `visitorPhotoVersion`; `visitorName` is now the name when there is one. Old comments by incomplete profiles still show the `@handle`.
- Privacy policy names what a reader page shows.
