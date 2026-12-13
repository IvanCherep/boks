"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { defineMessages, plural } from "@/lib/i18n/messages";
import { readableBoksError } from "@/lib/boks/errors";
import {
  bookCoverPath,
  bookPath,
  booksPath,
  buyLabel,
  normalizeShopUrl,
  sellerForUrl,
  slugFromTitle,
  type BookAvailability,
} from "@/lib/boks/author-books/model";
import { deleteMyBook, loadMyBooks, prepareCover, saveMyBook, saveMyBooksOrder, type BookDraft, type CoverUpload, type MyBook, type MyBooks } from "@/components/boks/author-books/data";
import { Icon, Sheet, Topbar } from "./ui";

/**
 * "Books" in the author cabinet (2026-12-12): the author's printed books,
 * shown on their page behind a "Books" button that appears with the first
 * book and goes with the last. A list, and one form per book; quiet on
 * purpose, since few authors have printed books.
 */

export type BooksView = "books" | "book-edit";
export const booksViews = new Set<string>(["books", "book-edit"]);

const words = defineMessages(
  {
    title: "Books",
    back: "Back",
    language: "Switch language",
    intro: "Your printed books. Once there is one here, a “Books” button appears on your page next to “Follow”, with each book's cover, description and a link to buy it.",
    shown: "The “Books” button is on your page.",
    closedPage: "Your page is not open yet: readers will see the books once it is.",
    openAsReader: "See as readers do",
    empty: "No books yet.",
    add: "Add a book",
    edit: "Edit",
    up: "Move up",
    down: "Move down",
    onSale: (shop: string) => `On sale · ${shop}`,
    onSaleNoShop: "No shop link",
    upcoming: "Coming soon",
    count: (n: number) => `${n} ${n === 1 ? "book" : "books"} on your page`,
    entryHint: "Add your printed books: a “Books” button appears on your page.",
    loading: "Loading…",
    loadFailed: "Could not load your books.",
    retry: "Try again",
    newBook: "New book",
    editBook: "Book",
    cover: "Cover",
    coverHint: "The front cover, JPEG, PNG or WebP, at least 600 px wide.",
    coverPick: "Choose a cover",
    coverChange: "Change the cover",
    coverErrors: {
      "not-image": "This file is not a picture.",
      "too-small": "The picture is too small: at least 600 px wide works best.",
      "not-book": "This does not look like a book cover: it should be upright.",
      "too-large": "The picture is too large even after compression.",
    } as Record<string, string>,
    bookTitle: "Title",
    status: "Status",
    available: "On sale",
    soon: "Coming soon",
    shop: "Where to buy",
    shopPlaceholder: "https://zebrae.net/product/…",
    shopHint: "A link to this book in the shop. Readers open it in a new tab.",
    shopBadUrl: "This is not a web address.",
    shopButton: (label: string) => `The button will read “${label}”.`,
    shopUpcoming: "While the book is “Coming soon”, no buy button is shown.",
    description: "About the book",
    descriptionHint: "Separate paragraphs with an empty line.",
    works: "Pieces from the book on boks",
    worksHint: "Tick the boks that are in this book. They are listed on its page in this order.",
    worksNone: "You have no published boks yet.",
    inBook: "In the book",
    quote: "A quotation about the book",
    optional: "optional",
    quoteText: "Quotation",
    quoteCredit: "Who said it",
    quoteCreditPlaceholder: "Name, publication",
    quoteUrl: "Link to the source",
    save: "Save",
    saving: "Saving…",
    saved: "The book is saved",
    unsaved: "Not saved",
    needed: "A cover and a title are needed.",
    saveFailed: "Could not save the book.",
    delete: "Delete the book",
    deleteTitle: "Delete the book?",
    deleteBody: "It leaves your page at once. Your boks stay where they are.",
    deleteLast: "It is your only book: the “Books” button leaves your page too.",
    cancel: "Cancel",
    deleted: "The book is deleted",
    deleteFailed: "Could not delete the book.",
    orderFailed: "Could not change the order.",
    leaveTitle: "Leave without saving?",
    leaveBody: "The changes to this book will be lost.",
    leave: "Leave",
    stay: "Stay",
    close: "Close",
  },
  {
    ru: {
      title: "Книги",
      back: "Назад",
      language: "Сменить язык",
      intro: "Ваши изданные книги. Как только здесь появится хотя бы одна, на вашей странице рядом с «Подписаться» появится кнопка «Книги»: обложки, описание и ссылка на покупку.",
      shown: "Кнопка «Книги» есть на вашей странице.",
      closedPage: "Ваша страница ещё закрыта: читатели увидят книги, когда вы её откроете.",
      openAsReader: "Посмотреть как читатель",
      empty: "Книг пока нет.",
      add: "Добавить книгу",
      edit: "Изменить",
      up: "Выше",
      down: "Ниже",
      onSale: (shop: string) => `В продаже · ${shop}`,
      onSaleNoShop: "Без ссылки на покупку",
      upcoming: "Скоро в продаже",
      count: (n: number) => `${n} ${plural("ru", n, { one: "книга", few: "книги", many: "книг", other: "книги" })} на вашей странице`,
      entryHint: "Добавьте изданные книги: на странице появится кнопка «Книги».",
      loading: "Загружаем…",
      loadFailed: "Не удалось загрузить книги.",
      retry: "Попробовать ещё раз",
      newBook: "Новая книга",
      editBook: "Книга",
      cover: "Обложка",
      coverHint: "Лицевая сторона обложки, JPEG, PNG или WebP, от 600 px в ширину.",
      coverPick: "Выбрать обложку",
      coverChange: "Заменить обложку",
      coverErrors: {
        "not-image": "Этот файл не картинка.",
        "too-small": "Картинка слишком маленькая: лучше от 600 px в ширину.",
        "not-book": "Не похоже на обложку книги: она должна быть вертикальной.",
        "too-large": "Картинка слишком большая даже после сжатия.",
      } as Record<string, string>,
      bookTitle: "Название",
      status: "Статус",
      available: "В продаже",
      soon: "Скоро в продаже",
      shop: "Где купить",
      shopPlaceholder: "https://zebrae.net/product/…",
      shopHint: "Ссылка на эту книгу в магазине. У читателя она откроется в новой вкладке.",
      shopBadUrl: "Это не похоже на адрес сайта.",
      shopButton: (label: string) => `На кнопке будет: «${label}».`,
      shopUpcoming: "Пока книга «Скоро в продаже», кнопки покупки нет.",
      description: "О книге",
      descriptionHint: "Абзацы разделяйте пустой строкой.",
      works: "Произведения из книги на boks",
      worksHint: "Отметьте боки, которые вошли в эту книгу. На её странице они будут в этом порядке.",
      worksNone: "У вас пока нет опубликованных боков.",
      inBook: "В книге",
      quote: "Цитата о книге",
      optional: "необязательно",
      quoteText: "Цитата",
      quoteCredit: "Кто сказал",
      quoteCreditPlaceholder: "Имя, издание",
      quoteUrl: "Ссылка на источник",
      save: "Сохранить",
      saving: "Сохраняем…",
      saved: "Книга сохранена",
      unsaved: "Не сохранено",
      needed: "Нужны обложка и название.",
      saveFailed: "Не удалось сохранить книгу.",
      delete: "Удалить книгу",
      deleteTitle: "Удалить книгу?",
      deleteBody: "Она сразу исчезнет с вашей страницы. Боки останутся на месте.",
      deleteLast: "Это ваша единственная книга: кнопка «Книги» тоже исчезнет со страницы.",
      cancel: "Отмена",
      deleted: "Книга удалена",
      deleteFailed: "Не удалось удалить книгу.",
      orderFailed: "Не удалось изменить порядок.",
      leaveTitle: "Уйти без сохранения?",
      leaveBody: "Изменения в этой книге пропадут.",
      leave: "Уйти",
      stay: "Остаться",
      close: "Закрыть",
    },
  }
);

type Words = (typeof words)["en"];

/** Which book the form edits; kept for this tab only, like the composer's draft. */
let editing: { id: string | null } | null = null;

export function openBookEditor(id: string | null) {
  editing = { id };
}

/** The line in the cabinet's library that leads here. */
export function BooksEntry({ onOpen }: { onOpen: () => void }) {
  const w = useMessages(words);
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadMyBooks().then((books) => !cancelled && setCount(books.books.length)).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  return (
    <button type="button" className="draft-strip amp-strip bks-entry" onClick={onOpen}>
      <span className="draft-icon"><Icon name="book" /></span>
      <span>
        <strong>{w.title}</strong>
        <small>{count ? w.count(count) : w.entryHint}</small>
      </span>
      <span className="draft-continue"><Icon name="arrow" /></span>
    </button>
  );
}

export function Books({ view, go, toast }: { view: BooksView; go: (next: "library" | BooksView) => void; toast: (text: string) => void }) {
  const w = useMessages(words);
  const [data, setData] = useState<MyBooks | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fetchBooks = useCallback(() => loadMyBooks().then(
    (answer) => { setData(answer); setFailed(null); },
    (error) => setFailed(readableBoksError(error, w.loadFailed)),
  ), [w.loadFailed]);
  const load = () => { setFailed(null); void fetchBooks(); };
  useEffect(() => {
    void fetchBooks();
  }, [fetchBooks]);

  if (view === "book-edit" && editing && data) {
    const book = editing.id ? data.books.find((item) => item.id === editing!.id) ?? null : null;
    if (!editing.id || book) {
      return (
        <BookEditor
          key={book?.id ?? "new"}
          w={w}
          data={data}
          book={book}
          onDone={(message) => {
            editing = null;
            if (message) toast(message);
            void load();
            go("books");
          }}
          onBack={() => { editing = null; go("books"); }}
        />
      );
    }
  }

  async function move(index: number, by: -1 | 1) {
    if (!data?.spaceId) return;
    const ids = data.books.map((book) => book.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(index + by, 0, moved);
    const before = data;
    setData({ ...data, books: ids.map((id) => data.books.find((book) => book.id === id)!) });
    setBusy(true);
    try {
      await saveMyBooksOrder(data.spaceId, ids);
    } catch (error) {
      setData(before);
      toast(readableBoksError(error, w.orderFailed));
    } finally {
      setBusy(false);
    }
  }

  const books = data?.books ?? [];
  const live = data?.status === "published";
  return (
    <main className="page pe-page bks-page">
      <Topbar title={w.title} backLabel={w.back} languageLabel={w.language} onBack={() => go("library")} />
      <header className="pe-heading">
        <h1>{w.title}</h1>
        <p>{w.intro}</p>
      </header>
      {!data ? (
        failed ? (
          <div className="pe-error" role="alert">
            <strong>{failed}</strong>
            <p><button type="button" className="pe-photo-link" onClick={() => void load()}>{w.retry}</button></p>
          </div>
        ) : <p className="pe-form-note">{w.loading}</p>
      ) : (
        <>
          {books.length > 0 && data.handle && (
            <p className="bks-state">
              <span>{live ? w.shown : w.closedPage}</span>
              {live && <a href={booksPath(data.handle)} target="_blank" rel="noopener noreferrer">{w.openAsReader} <Icon name="arrow" /></a>}
            </p>
          )}
          {books.length === 0 ? <p className="bks-empty">{w.empty}</p> : (
            <ol className="bks-list">
              {books.map((book, index) => {
                const cover = bookCoverPath(book, "s");
                const offer = book.offers[0];
                return (
                  <li key={book.id} className="bks-row">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {cover ? <img className="bks-thumb" src={cover} alt="" width={book.cover?.width} height={book.cover?.height} /> : <span className="bks-thumb" />}
                    <span className="bks-row__text">
                      <strong>{book.title}</strong>
                      <small>{book.availability === "upcoming" ? w.upcoming : offer ? w.onSale(offer.sellerName ?? hostOf(offer.url)) : w.onSaleNoShop}</small>
                      {live && data.handle && <a href={bookPath(data.handle, book.slug)} target="_blank" rel="noopener noreferrer">{bookPath(data.handle, book.slug)}</a>}
                    </span>
                    <span className="bks-row__tools">
                      <button type="button" className="icon-btn" aria-label={`${w.up}: ${book.title}`} disabled={busy || index === 0} onClick={() => void move(index, -1)}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6" /></svg>
                      </button>
                      <button type="button" className="icon-btn" aria-label={`${w.down}: ${book.title}`} disabled={busy || index === books.length - 1} onClick={() => void move(index, 1)}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14m-6-6 6 6 6-6" /></svg>
                      </button>
                      <button type="button" className="btn btn-secondary bks-edit" onClick={() => { openBookEditor(book.id); go("book-edit"); }}>{w.edit}</button>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
          {data.canAdd && (
            <button type="button" className="btn btn-red bks-add" onClick={() => { openBookEditor(null); go("book-edit"); }}>
              <Icon name="plus" /> {w.add}
            </button>
          )}
        </>
      )}
    </main>
  );
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function draftOf(book: MyBook | null): BookDraft {
  return {
    id: book?.id,
    title: book?.title ?? "",
    availability: book?.availability ?? "available",
    description: book?.description ?? "",
    quote: book?.quote ?? "",
    quoteCredit: book?.quoteCredit ?? "",
    quoteUrl: book?.quoteUrl ?? "",
    shopUrl: book?.offers[0]?.url ?? "",
    works: book?.workIds ?? [],
  };
}

function BookEditor({ w, data, book, onDone, onBack }: { w: Words; data: MyBooks; book: MyBook | null; onDone: (message?: string) => void; onBack: () => void }) {
  const language = useUiLanguage();
  const initial = useMemo(() => draftOf(book), [book]);
  const [draft, setDraft] = useState<BookDraft>(initial);
  const [cover, setCover] = useState<(CoverUpload & { preview: string }) | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"delete" | "leave" | null>(null);
  const [quoteOpen, setQuoteOpen] = useState(Boolean(initial.quote));
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (cover) URL.revokeObjectURL(cover.preview); }, [cover]);

  const dirty = Boolean(cover) || JSON.stringify(draft) !== JSON.stringify(initial);
  const shopUrl = draft.shopUrl?.trim() ? normalizeShopUrl(draft.shopUrl) : null;
  const shopInvalid = Boolean(draft.shopUrl?.trim()) && !shopUrl;
  const seller = shopUrl ? sellerForUrl(shopUrl, data.sellers) : null;
  const coverSrc = cover?.preview ?? (book ? bookCoverPath(book, "s") : null);
  const ready = draft.title.trim() !== "" && Boolean(coverSrc) && !shopInvalid;
  const titles = new Map(data.boks.map((bok) => [bok.id, bok.title]));
  const chosen = draft.works.filter((id) => titles.has(id));
  const set = (patch: Partial<BookDraft>) => setDraft((current) => ({ ...current, ...patch }));

  async function pick(picked: File | undefined) {
    if (!picked) return;
    setCoverError(null);
    setCoverBusy(true);
    try {
      setCover(await prepareCover(picked));
    } catch (problem) {
      const code = problem instanceof Error ? problem.message : "not-image";
      setCoverError(w.coverErrors[code] ?? w.coverErrors["not-image"]);
    } finally {
      setCoverBusy(false);
      if (file.current) file.current.value = "";
    }
  }

  async function save() {
    if (!ready || saving) return;
    setSaving(true);
    setError(null);
    try {
      await saveMyBook(data.spaceId, {
        ...draft,
        title: draft.title.trim(),
        slug: book ? undefined : slugFromTitle(draft.title),
        shopUrl,
        works: chosen,
      }, cover ? { image: cover.image, width: cover.width, height: cover.height } : null);
      onDone(w.saved);
    } catch (problem) {
      setError(readableBoksError(problem, w.saveFailed));
      setSaving(false);
    }
  }

  async function remove() {
    if (!book) return;
    setSaving(true);
    try {
      await deleteMyBook(book.id);
      onDone(w.deleted);
    } catch (problem) {
      setSheet(null);
      setError(readableBoksError(problem, w.deleteFailed));
      setSaving(false);
    }
  }

  function toggleWork(id: string) {
    set({ works: chosen.includes(id) ? chosen.filter((item) => item !== id) : [...chosen, id] });
  }

  function moveWork(index: number, by: -1 | 1) {
    const next = [...chosen];
    const [moved] = next.splice(index, 1);
    next.splice(index + by, 0, moved);
    set({ works: next });
  }

  const back = () => (dirty ? setSheet("leave") : onBack());
  const availability: { value: BookAvailability; label: string }[] = [
    { value: "available", label: w.available },
    { value: "upcoming", label: w.soon },
  ];

  return (
    <main className="page pe-page bks-page bks-editor">
      <Topbar title={w.title} backLabel={w.back} languageLabel={w.language} onBack={back} />
      <header className="pe-heading">
        <h1>{book ? book.title : w.newBook}</h1>
      </header>
      <div className="pe-editor-grid">
        <div className="bks-cover-column">
          <button type="button" className="bks-cover" onClick={() => file.current?.click()} disabled={coverBusy || saving} aria-label={coverSrc ? w.coverChange : w.coverPick}>
            {/* Bound as on the books pages (book-binding.css): the author sees the cover as readers will. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {coverSrc ? <span className="bk-binding"><img src={coverSrc} alt="" /></span> : <span className="bks-cover__empty"><Icon name="upload" /><span>{w.coverPick}</span></span>}
          </button>
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => void pick(event.target.files?.[0])} />
          <div className="pe-photo-row">
            <div><strong>{w.cover}</strong><small>{w.coverHint}</small></div>
            <button type="button" className="pe-photo-link" disabled={coverBusy || saving} onClick={() => file.current?.click()}>
              {coverBusy ? w.loading : coverSrc ? w.coverChange : w.coverPick}
            </button>
          </div>
          {coverError && <p className="pe-field-error" role="alert">{coverError}</p>}
        </div>
        <div className="pe-details bks-fields">
          <label className="pe-field" htmlFor="bks-title">
            <span><strong>{w.bookTitle}</strong></span>
            <input id="bks-title" type="text" value={draft.title} maxLength={160} disabled={saving} onChange={(event) => set({ title: event.target.value })} />
          </label>

          <fieldset className="bks-choice">
            <legend>{w.status}</legend>
            {availability.map((option) => (
              <label key={option.value}>
                <input type="radio" name="bks-availability" value={option.value} checked={draft.availability === option.value} disabled={saving}
                  onChange={() => set({ availability: option.value })} />
                <span>{option.label}</span>
              </label>
            ))}
          </fieldset>

          <label className="pe-field" htmlFor="bks-shop">
            <span><strong>{w.shop}</strong><small>{w.optional}</small></span>
            <input id="bks-shop" type="url" inputMode="url" value={draft.shopUrl ?? ""} placeholder={w.shopPlaceholder} disabled={saving}
              aria-invalid={shopInvalid} aria-describedby="bks-shop-note" onChange={(event) => set({ shopUrl: event.target.value })} />
          </label>
          <p className="pe-form-note" id="bks-shop-note">
            {shopInvalid ? <span className="pe-field-error">{w.shopBadUrl}</span>
              : draft.availability === "upcoming" ? w.shopUpcoming
              : shopUrl ? w.shopButton(buyLabel(seller ?? { buyRu: null, buyEn: null }, language))
              : w.shopHint}
          </p>

          <label className="pe-field bks-area" htmlFor="bks-description">
            <span><strong>{w.description}</strong><small>{w.optional}</small></span>
            <textarea id="bks-description" rows={7} value={draft.description} maxLength={6000} disabled={saving} onChange={(event) => set({ description: event.target.value })} />
          </label>
          <p className="pe-form-note">{w.descriptionHint}</p>

          <section className="bks-works" aria-labelledby="bks-works-title">
            <h2 id="bks-works-title">{w.works}</h2>
            {data.boks.length === 0 ? <p className="pe-form-note">{w.worksNone}</p> : (
              <>
                <p className="pe-form-note">{w.worksHint}</p>
                {chosen.length > 0 && (
                  <ol className="bks-chosen" aria-label={w.inBook}>
                    {chosen.map((id, index) => (
                      <li key={id}>
                        <span>{index + 1}. {titles.get(id)}</span>
                        <button type="button" className="icon-btn" aria-label={`${w.up}: ${titles.get(id)}`} disabled={index === 0 || saving} onClick={() => moveWork(index, -1)}>
                          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6" /></svg>
                        </button>
                        <button type="button" className="icon-btn" aria-label={`${w.down}: ${titles.get(id)}`} disabled={index === chosen.length - 1 || saving} onClick={() => moveWork(index, 1)}>
                          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14m-6-6 6 6 6-6" /></svg>
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
                <ul className="bks-boks">
                  {data.boks.map((bok) => (
                    <li key={bok.id}>
                      <label>
                        <input type="checkbox" checked={chosen.includes(bok.id)} disabled={saving} onChange={() => toggleWork(bok.id)} />
                        <span>{bok.title}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="bks-quote">
            {!quoteOpen ? (
              <button type="button" className="pe-photo-link" onClick={() => setQuoteOpen(true)}>+ {w.quote}</button>
            ) : (
              <>
                <h2>{w.quote} <small>{w.optional}</small></h2>
                <label className="pe-field bks-area" htmlFor="bks-quote">
                  <span><strong>{w.quoteText}</strong></span>
                  <textarea id="bks-quote" rows={3} value={draft.quote} maxLength={1000} disabled={saving} onChange={(event) => set({ quote: event.target.value })} />
                </label>
                <label className="pe-field" htmlFor="bks-credit">
                  <span><strong>{w.quoteCredit}</strong></span>
                  <input id="bks-credit" type="text" value={draft.quoteCredit} maxLength={200} placeholder={w.quoteCreditPlaceholder} disabled={saving} onChange={(event) => set({ quoteCredit: event.target.value })} />
                </label>
                <label className="pe-field" htmlFor="bks-source">
                  <span><strong>{w.quoteUrl}</strong></span>
                  <input id="bks-source" type="url" inputMode="url" value={draft.quoteUrl} placeholder="https://" disabled={saving} onChange={(event) => set({ quoteUrl: event.target.value })} />
                </label>
              </>
            )}
          </section>

          {book && (
            <button type="button" className="bks-delete" disabled={saving} onClick={() => setSheet("delete")}>
              <Icon name="trash" /> {w.delete}
            </button>
          )}
          {error && <div className="pe-error" role="alert"><strong>{error}</strong></div>}
        </div>
      </div>
      <footer className="pe-save-bar">
        <div className="pe-save-state" aria-live="polite">{saving ? w.saving : !ready ? w.needed : dirty ? w.unsaved : ""}</div>
        <button type="button" className="btn pe-save" disabled={!ready || saving || !dirty} onClick={() => void save()}>
          {saving ? <span className="pe-spinner" aria-hidden="true" /> : <Icon name="check" />}
          <span>{saving ? w.saving : w.save}</span>
        </button>
      </footer>
      {sheet === "delete" && book && (
        <Sheet title={w.deleteTitle} closeLabel={w.close} onClose={() => setSheet(null)}>
          <p>{w.deleteBody}</p>
          {data.books.length === 1 && <p>{w.deleteLast}</p>}
          <p className="serif" style={{ fontSize: 25, marginTop: 16 }}>{book.title}</p>
          <div className="sheet-buttons">
            <button type="button" className="btn btn-secondary" onClick={() => setSheet(null)}>{w.cancel}</button>
            <button type="button" className="btn btn-red" disabled={saving} onClick={() => void remove()}>{w.delete}</button>
          </div>
        </Sheet>
      )}
      {sheet === "leave" && (
        <Sheet title={w.leaveTitle} closeLabel={w.close} onClose={() => setSheet(null)}>
          <p>{w.leaveBody}</p>
          <div className="sheet-buttons">
            <button type="button" className="btn btn-secondary" onClick={() => setSheet(null)}>{w.stay}</button>
            <button type="button" className="btn btn-red" onClick={onBack}>{w.leave}</button>
          </div>
        </Sheet>
      )}
    </main>
  );
}
