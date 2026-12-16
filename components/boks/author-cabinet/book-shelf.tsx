import { useState } from "react";
import { bookCoverPath, type BookCard } from "@/lib/boks/author-books/model";
import { defineMessages } from "@/lib/i18n/messages";
import { useMessages } from "@/components/boks/ui-language";
import { Icon } from "./ui";
import "@/app/author-cabinet-books.css";

const words = defineMessages({
  edit: "Edit", upcoming: "Coming soon", earlier: "Move earlier", later: "Move later",
}, { ru: {
  edit: "Изменить", upcoming: "Скоро в продаже", earlier: "Передвинуть ближе к началу", later: "Передвинуть ближе к концу",
} });

type ShelfProps = {
  books: BookCard[];
  onEdit?: (id: string) => void;
  onMove?: (from: number, to: number) => void;
  busy?: boolean;
};

/** The same cover, binding and baseline in the cabinet and the reader preview. */
export function BookShelf({ books, onEdit, onMove, busy }: ShelfProps) {
  const w = useMessages(words);
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  function clearDrag() { setDrag(null); setOver(null); }

  return (
    <ol className="bks-shelf">
      {books.map((book, index) => {
        const src = bookCoverPath(book, "s");
        const cover = <span className="bk-binding">
          {src ? <img src={src} width={book.cover?.width} height={book.cover?.height} alt="" draggable={false}
            loading={index < 4 ? "eager" : "lazy"} decoding="async" /> :
            <span className="bk-binding__blank" aria-hidden="true">{book.title}</span>}
        </span>;
        const name = <span className="bks-name">{book.title}
          {book.availability === "upcoming" && <small>{w.upcoming}</small>}
        </span>;
        return (
          <li key={book.id} className={over === index && drag !== index ? "is-target" : undefined}>
            {onMove ? (
              <div className="bks-edition bks-moving" draggable={!busy}
                onDragStart={event => {
                  event.dataTransfer.setData("text/plain", book.title);
                  event.dataTransfer.effectAllowed = "move";
                  setDrag(index);
                }}
                onDragOver={event => { if (drag !== null) { event.preventDefault(); setOver(index); } }}
                onDrop={event => {
                  if (drag === null) return;
                  event.preventDefault();
                  onMove(drag, index);
                  clearDrag();
                }}
                onDragEnd={clearDrag}>
                {cover}
                <div className="bks-move">
                  <button type="button" aria-label={w.earlier + " · " + book.title}
                    disabled={busy || !index} onClick={() => onMove(index, index - 1)}><Icon name="back" /></button>
                  <span>{index + 1}</span>
                  <button type="button" aria-label={w.later + " · " + book.title}
                    disabled={busy || index === books.length - 1} onClick={() => onMove(index, index + 1)}><Icon name="arrow" /></button>
                </div>
              </div>
            ) : onEdit ? (
              <button type="button" className="bks-edition" aria-label={w.edit + " · " + book.title}
                onClick={() => onEdit(book.id)}>{cover}{name}</button>
            ) : (
              <a className="bks-edition" href={"#" + encodeURIComponent(book.slug)}>{cover}{name}</a>
            )}
          </li>
        );
      })}
    </ol>
  );
}
