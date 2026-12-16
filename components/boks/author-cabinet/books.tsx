"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { defineMessages } from "@/lib/i18n/messages";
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
import { BookShelf } from "./book-shelf";
import { Icon, Sheet, Thumb } from "./ui";
import { piece, useCabinet } from "./cabinet-data";

export type BooksView = "books" | "book-edit" | `book-edit/${string}`;
export const isBooksView = (view: string): view is BooksView =>
  view === "books" || view === "book-edit" || /^book-edit\/[^/]+$/.test(view);

const words = defineMessages(
  {
    title: "Books",
    back: "Books",
    order: "Arrange books",
    done: "Done",
    bookPage: "Book page",
    about: "About",
    contents: "Boks in the book",
    contentsHint: "Choose which boks to show on the book page and in what order.",
    find: "Find a bok",
    notFound: "No matching boks.",
    removeWork: "Remove from book",
    addWork: "Add to book",
    openShop: "Open shop",
    titlePlaceholder: "Book title",
    descriptionPlaceholder: "A few words about the book",
    missing: "Book not found.",
    duplicate: "This title generates the same address as another book. Try a more specific title.",
    intro: "Add your first book to your author page.",
    closedPage: "Your books will appear when your author page opens.",
    openAsReader: "Reader view",
    empty: "No books yet.",
    add: "Add a book",
    up: "Move up",
    down: "Move down",
    loading: "Loading…",
    loadFailed: "Could not load your books.",
    retry: "Try again",
    coverHint: "JPEG, PNG or WebP",
    coverPick: "Choose a cover",
    coverChange: "Change the cover",
    coverErrors: {
      "not-image": "This file is not a picture.",
      "too-small": "Each side must be at least 200 px.",
      "not-book": "Choose a portrait cover.",
      "too-large": "The picture is too large even after compression.",
    } as Record<string, string>,
    status: "Status",
    available: "On sale",
    soon: "Coming soon",
    shop: "Purchase link",
    shopPlaceholder: "https://",
    shopBadUrl: "Enter a valid website address.",
    shopButton: (label: string) => `The button will read “${label}”.`,
    shopUpcoming: "The buy button is hidden until the book goes on sale.",
    description: "Description",
    worksNone: "You have no published boks yet.",
    quote: "Review excerpt",
    quoteHint: "Choose one passage from a review to show on the book page.",
    quoteText: "Quote",
    quoteCredit: "Reviewer",
    quoteCreditPlaceholder: "Name or publication",
    quoteUrl: "Link to the review",
    save: "Save",
    saving: "Saving…",
    saved: "The book is saved",
    saveFailed: "Could not save the book.",
    delete: "Delete the book",
    deleteTitle: "Delete the book?",
    deleteBody: "It leaves your page at once. Your boks stay where they are.",
    deleteLast: "This also removes the Books button from your page.",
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
      back: "Книги",
      order: "Порядок книг",
      done: "Готово",
      bookPage: "Страница книги",
      about: "О книге",
      contents: "Боки из\u00a0книги",
      contentsHint: "Выберите, какие боки показать на странице книги и в каком порядке.",
      find: "Найти бок",
      notFound: "Таких боков нет.",
      removeWork: "Убрать из книги",
      addWork: "Добавить в книгу",
      openShop: "Открыть магазин",
      titlePlaceholder: "Название книги",
      descriptionPlaceholder: "Несколько слов о книге",
      missing: "Книга не найдена.",
      duplicate: "У другой книги уже такой адрес. Уточните название, чтобы адрес отличался.",
      intro: "Добавьте первую книгу на страницу автора.",
      closedPage: "Книги появятся у читателей, когда откроется страница автора.",
      openAsReader: "Как видят читатели",
      empty: "Книг пока нет.",
      add: "Добавить книгу",
      up: "Выше",
      down: "Ниже",
      loading: "Загружаем…",
      loadFailed: "Не удалось загрузить книги.",
      retry: "Попробовать ещё раз",
      coverHint: "JPEG, PNG или WebP",
      coverPick: "Выбрать обложку",
      coverChange: "Заменить обложку",
      coverErrors: {
        "not-image": "Этот файл не картинка.",
        "too-small": "Нужно хотя бы 200 пикселей по каждой стороне.",
        "not-book": "Выберите вертикальную обложку.",
        "too-large": "Картинка слишком большая даже после сжатия.",
      } as Record<string, string>,
      status: "Статус",
      available: "В продаже",
      soon: "Скоро в продаже",
      shop: "Ссылка на покупку",
      shopPlaceholder: "https://",
      shopBadUrl: "Проверьте адрес сайта.",
      shopButton: (label: string) => `На кнопке будет: «${label}».`,
      shopUpcoming: "Ссылка появится у читателей, когда книга поступит в продажу.",
      description: "Описание",
      worksNone: "У вас пока нет опубликованных боков.",
      quote: "Цитата из\u00a0отзыва",
      quoteHint: "Добавьте на страницу книги фрагмент отзыва или рецензии.",
      quoteText: "Текст цитаты",
      quoteCredit: "Автор отзыва",
      quoteCreditPlaceholder: "Имя или название издания",
      quoteUrl: "Ссылка на полный отзыв",
      save: "Сохранить",
      saving: "Сохраняем…",
      saved: "Книга сохранена",
      saveFailed: "Не удалось сохранить книгу.",
      delete: "Удалить книгу",
      deleteTitle: "Удалить книгу?",
      deleteBody: "Она сразу исчезнет с вашей страницы. Боки останутся на месте.",
      deleteLast: "Кнопка «Книги» тоже исчезнет со страницы автора.",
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

type LeaveGuard = (leave: (() => void) | null) => void;

export function Books({ view, go, toast, leaveGuard }: {
  view: BooksView;
  go: (next: BooksView) => void;
  toast: (text: string) => void;
  leaveGuard: LeaveGuard;
}) {
  const w = useMessages(words);
  const [data, setData] = useState<MyBooks | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [order, setOrder] = useState<MyBook[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    loadMyBooks().then(answer => { if (current) setData(answer); },
      () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [retry]);

  if (!data) return failed ? (
    <div className="bks-empty" role="alert">{w.loadFailed}
      <button type="button" onClick={() => { setFailed(false); setRetry(n => n + 1); }}>{w.retry}</button>
    </div>
  ) : <p className="bks-empty" role="status">{w.loading}</p>;

  if (view !== "books") {
    const id = view.split("/")[1];
    const book = data.books.find(item => item.id === id) ?? null;
    if (id && !book) return <div className="bks-empty">{w.missing}
      <button type="button" onClick={() => go("books")}>{w.back}</button></div>;
    return <BookEditor key={view} w={w} data={data} book={book} leaveGuard={leaveGuard}
      onDone={message => { toast(message); setRetry(n => n + 1); go("books"); }}
      onBack={() => go("books")} />;
  }

  const { books } = data;
  const live = data.status === "published" && Boolean(data.handle);
  function move(from: number, to: number) {
    if (!order || busy || from === to || to < 0 || to >= order.length) return;
    const next = [...order];
    next.splice(to, 0, ...next.splice(from, 1));
    setOrder(next);
  }
  async function saveOrder() {
    if (!data?.spaceId || !order || busy) return;
    if (order.every((book, i) => book.id === books[i].id)) { setOrder(null); return; }
    setBusy(true);
    try {
      await saveMyBooksOrder(data.spaceId, order.map(book => book.id));
      setData({ ...data, books: order });
      setOrder(null);
    } catch (error) {
      toast(readableBoksError(error, w.orderFailed));
    } finally { setBusy(false); }
  }

  return (
    <main className="bks-cabinet">
      <header className="bks-heading">
        <h1>{w.title}<span className="au-period">.</span></h1>
        {order ? <>
          <button className="bks-subtle" type="button" disabled={busy} onClick={() => setOrder(null)}>{w.cancel}</button>
          <button className="bks-primary" type="button" disabled={busy} onClick={saveOrder}>{busy ? w.saving : w.done}</button>
        </> : <>
          <div className="bks-tools">
            {books.length > 1 && <button className="bks-subtle" type="button" onClick={() => setOrder(books)}>{w.order}</button>}
            {live && books.length > 0 && <a className="bks-reader" href={booksPath(data.handle ?? "")} target="_blank" rel="noopener noreferrer">
              <Icon name="eye" />{w.openAsReader}
            </a>}
          </div>
          {data.canAdd && <button type="button" className="bks-primary" onClick={() => go("book-edit")}>
            <Icon name="plus" />{w.add}
          </button>}
        </>}
      </header>
      {!books.length ? <div className="bks-empty"><h2>{w.empty}</h2><p>{w.intro}</p></div> : <>
        {!live && <p className="bks-note">{w.closedPage}</p>}
        <BookShelf books={order ?? books} onEdit={id => go(`book-edit/${id}`)}
          onMove={order ? move : undefined} busy={busy} />
      </>}
    </main>
  );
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

type BookSection = "about" | "contents" | "quote";
const sections: BookSection[] = ["about", "contents", "quote"];
const searchable = (text: string) => text.trim().toLowerCase().replaceAll("ё", "е");

function BookEditor({ w, data, book, leaveGuard, onDone, onBack }: {
  w: Words; data: MyBooks; book: MyBook | null; leaveGuard: LeaveGuard;
  onDone: (message: string) => void; onBack: () => void;
}) {
  useCabinet();
  const language = useUiLanguage();
  const initial = useMemo(() => {
    const draft = draftOf(book);
    const published = new Set(data.boks.map(bok => bok.id));
    return { ...draft, works: draft.works.filter(id => published.has(id)) };
  }, [book, data.boks]);
  const [draft, setDraft] = useState<BookDraft>(initial);
  const [cover, setCover] = useState<(CoverUpload & { preview: string }) | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"delete" | "leave" | null>(null);
  const [section, setSection] = useState<BookSection>("about");
  const [query, setQuery] = useState("");
  const title = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (cover) URL.revokeObjectURL(cover.preview); }, [cover]);

  const dirty = Boolean(cover) || JSON.stringify(draft) !== JSON.stringify(initial);
  const shopUrl = draft.shopUrl?.trim() ? normalizeShopUrl(draft.shopUrl) : null;
  const shopInvalid = Boolean(draft.shopUrl?.trim()) && !shopUrl;
  const quoteUrl = draft.quoteUrl.trim() ? normalizeShopUrl(draft.quoteUrl) : null;
  const quoteInvalid = Boolean(draft.quoteUrl.trim()) && !quoteUrl;
  const coverSrc = cover?.preview ?? (book ? bookCoverPath(book, "m") : null);
  const slug = book ? undefined : slugFromTitle(draft.title);
  const duplicate = Boolean(slug && draft.title.trim() && data.books.some(item => item.slug === slug));
  const ready = !duplicate && draft.title.trim() !== "" && Boolean(coverSrc) && !shopInvalid && !quoteInvalid && !coverBusy;
  const { ordered, positions } = useMemo(() => {
    const positions = new Map(draft.works.map((id, index) => [id, index]));
    const ordered = [...data.boks].sort((a,b) =>
      (positions.get(a.id) ?? draft.works.length) - (positions.get(b.id) ?? draft.works.length));
    return { ordered, positions };
  }, [data.boks, draft.works]);
  const match = searchable(query);
  const results = match ? ordered.filter(bok => searchable(bok.title).includes(match)) : ordered;
  const chosen = draft.works;
  const set = (patch: Partial<BookDraft>) => {
    setError(null);
    setDraft(current => ({ ...current, ...patch }));
  };

  // The heading is the title input. Keep the whole title visible even when it wraps.
  useLayoutEffect(() => {
    const el = title.current;
    if (!el) return;
    const measure = () => { el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el.parentElement!);
    return () => observer.disconnect();
  }, [draft.title]);

  useEffect(() => {
    if (!dirty && !saving) return;
    leaveGuard(() => { if (!saving) setSheet("leave"); });
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => { leaveGuard(null); window.removeEventListener("beforeunload", warn); };
  }, [dirty, saving, leaveGuard]);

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
    if (!ready || saving || !data.spaceId) return;
    setSaving(true);
    setError(null);
    try {
      await saveMyBook(data.spaceId, {
        ...draft,
        title: draft.title.trim(),
        slug,
        shopUrl,
        quoteUrl: quoteUrl ?? "",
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
    <main className="bks-cabinet bks-editor">
      <header className="bks-bar">
        <button type="button" className="bks-subtle bks-back" onClick={back} disabled={saving}>
          <Icon name="back" />{w.back}
        </button>
        {book && data.status === "published" && data.handle && <a className="bks-read-link"
          href={bookPath(data.handle ?? "", book.slug)} target="_blank" rel="noopener noreferrer" aria-label={w.bookPage}>
          <Icon name="eye" /><span>{w.bookPage}</span>
        </a>}
        <button type="button" className="bks-primary" disabled={!ready || saving || !dirty} onClick={save}>
          {saving ? w.saving : w.save}
        </button>
      </header>

      <div className="bks-spread">
        <div className="bks-art">
          <button type="button" className="bks-pick" onClick={() => file.current?.click()} disabled={coverBusy || saving}>
            {coverSrc ? <span className="bk-binding"><img src={coverSrc} alt="" /></span>
              : <span className="bks-blank" aria-hidden="true"><Icon name="upload" /></span>}
            <span className="bks-change">{coverBusy ? w.loading : coverSrc ? w.coverChange : w.coverPick}</span>
          </button>
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden
            onChange={event => void pick(event.target.files?.[0])} />
          {!coverSrc && <p className="bks-note">{w.coverHint}</p>}
          {coverError && <p className="bks-error" role="alert">{coverError}</p>}
        </div>
        <label className="bks-title">
          <textarea ref={title} rows={1} value={draft.title} maxLength={160} disabled={saving}
            aria-label={w.titlePlaceholder} placeholder={w.titlePlaceholder} aria-invalid={duplicate} required
            onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }}
            onChange={event => set({ title: event.target.value.replace(/[\r\n]+/g, " ") })} />
          <Icon name="write" />
        </label>
        <div className="bks-details">
          {duplicate && <p className="bks-error" role="alert">{w.duplicate}</p>}
          <div className="bks-tabs">
            {sections.map(key => (
              <button key={key} type="button" aria-pressed={section === key} onClick={() => setSection(key)}>
                <span>{w[key]}</span>
                {key === "contents" && chosen.length > 0 && <small>{chosen.length}</small>}
                {((key === "about" && shopInvalid) || (key === "quote" && quoteInvalid)) &&
                  <small className="bks-error" aria-label={w.shopBadUrl}>!</small>}
              </button>
            ))}
          </div>
          <div className="bks-fields" hidden={section !== "about"}>
            <fieldset className="bks-availability" aria-label={w.status}>
              {availability.map(option => (
                <label key={option.value}>
                  <input type="radio" name="bks-availability" value={option.value}
                    checked={draft.availability === option.value} disabled={saving}
                    onChange={() => set({ availability: option.value })} />
                  <span>{option.label}</span>
                </label>
              ))}
            </fieldset>
            <div className="bks-field">
              <label htmlFor="bks-shop">{w.shop}</label>
              <div className="bks-shop">
                <input id="bks-shop" type="url" inputMode="url" value={draft.shopUrl ?? ""} placeholder={w.shopPlaceholder}
                  autoComplete="off" disabled={saving} aria-invalid={shopInvalid}
                  onChange={event => set({ shopUrl: event.target.value })} />
                {shopUrl && <a href={shopUrl} target="_blank" rel="noopener noreferrer" aria-label={w.openShop}><Icon name="arrow" /></a>}
              </div>
              {shopInvalid ? <p className="bks-error" role="alert">{w.shopBadUrl}</p>
                : shopUrl && draft.availability === "upcoming" ? <p className="bks-note">{w.shopUpcoming}</p>
                : shopUrl ? <p className="bks-note">{w.shopButton(buyLabel(sellerForUrl(shopUrl, data.sellers) ?? { buyRu: null, buyEn: null }, language))}</p>
                : null}
            </div>
            <label className="bks-field">
              <span>{w.description}</span>
              <textarea rows={6} value={draft.description} maxLength={6000} disabled={saving} placeholder={w.descriptionPlaceholder}
                onChange={event => set({ description: event.target.value })} />
            </label>
          </div>
          <section className="bks-fields" hidden={section !== "contents"} aria-label={w.contents}>
            {!data.boks.length ? <p className="bks-note">{w.worksNone}</p> : <>
              <p className="bks-note">{w.contentsHint}</p>
              <label className="bks-search">
                <Icon name="search" />
                <input type="search" aria-label={w.find} placeholder={w.find} value={query}
                  onChange={event => setQuery(event.target.value)} />
              </label>
              {!results.length && <p className="bks-note" role="status">{w.notFound}</p>}
              <ul className="bks-boks">
                {results.map(bok => {
                  const position = positions.get(bok.id);
                  const selected = position !== undefined;
                  return <li key={bok.id} className={selected ? "is-chosen" : undefined}>
                    <Thumb className="bks-mini" id={bok.id} image={piece(bok.id)?.art ?? undefined} title={bok.title}/>
                    <span>{bok.title}</span>
                    {selected && !match && chosen.length > 1 && <>
                      <button type="button" aria-label={w.up + " · " + bok.title} className="bks-up"
                        disabled={position === 0 || saving} onClick={() => moveWork(position, -1)}><Icon name="arrow" /></button>
                      <button type="button" aria-label={w.down + " · " + bok.title} className="bks-down"
                        disabled={position === chosen.length - 1 || saving} onClick={() => moveWork(position, 1)}><Icon name="arrow" /></button>
                    </>}
                    <button type="button" className="bks-toggle" disabled={saving}
                      onClick={() => toggleWork(bok.id)} aria-label={(selected ? w.removeWork : w.addWork) + " · " + bok.title}>
                      <Icon name={selected ? "x" : "plus"} />
                    </button>
                  </li>;
                })}
              </ul>
            </>}
          </section>
          <div className="bks-fields" hidden={section !== "quote"}>
            <p className="bks-note">{w.quoteHint}</p>
            <label className="bks-field">
              <span>{w.quoteText}</span>
              <textarea rows={4} value={draft.quote} maxLength={1000} disabled={saving}
                onChange={event => set({ quote: event.target.value })} />
            </label>
            <label className="bks-field">
              <span>{w.quoteCredit}</span>
              <input type="text" value={draft.quoteCredit} maxLength={200} disabled={saving} placeholder={w.quoteCreditPlaceholder}
                onChange={event => set({ quoteCredit: event.target.value })} />
            </label>
            <label className="bks-field">
              <span>{w.quoteUrl}</span>
              <input type="url" inputMode="url" value={draft.quoteUrl} placeholder="https://" disabled={saving}
                aria-invalid={quoteInvalid} onChange={event => set({ quoteUrl: event.target.value })} />
              {quoteInvalid && <span className="bks-error" role="alert">{w.shopBadUrl}</span>}
            </label>
          </div>
          {error && <p className="bks-error" role="alert">{error}</p>}
          {book && <button type="button" className="bks-delete" disabled={saving} onClick={() => setSheet("delete")}>
            <Icon name="trash" />{w.delete}
          </button>}
        </div>
      </div>
      {sheet === "delete" && book && (
        <Sheet title={w.deleteTitle} closeLabel={w.close} onClose={() => setSheet(null)}>
          <div className="bks-confirm-book">
            {bookCoverPath(book, "s") && <img src={bookCoverPath(book, "s")!} alt="" />}
            <strong>{book.title}</strong>
          </div>
          <p>{w.deleteBody}</p>
          {data.books.length === 1 && <p>{w.deleteLast}</p>}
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
