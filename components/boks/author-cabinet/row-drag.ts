import type { PointerEvent } from "react";

/**
 * Moves a row of a list by its handle (Boks-Author-Card v152,
 * `studio-reorder.js`): the row follows the pointer, the others make room, the
 * page scrolls near the edges, Escape puts everything back. The list itself is
 * React's: only transforms change here, and `onDrop` gets the new place.
 */
export function startRowDrag(event: PointerEvent<HTMLElement>, onDrop: (from: number, to: number) => void) {
  const handle = event.currentTarget;
  const row = handle.closest("li");
  const list = row?.parentElement;
  if (!row || !list || !event.isPrimary || event.button !== 0) return;
  const rows = Array.from(list.children) as HTMLElement[];
  if (rows.length < 2) return;
  event.preventDefault();
  const from = rows.indexOf(row);
  const pointer = event.pointerId;
  const startY = event.clientY;
  const startScroll = window.scrollY;
  const boxes = rows.map((item) => item.getBoundingClientRect());
  const middles = boxes.map((box) => box.top + box.height / 2);
  let y = startY;
  let to = from;
  let moving = false;
  let frame = 0;

  const place = () => {
    const shift = y - startY + window.scrollY - startScroll;
    const middle = middles[from] + shift;
    to = from;
    while (to > 0 && middle < middles[to - 1]) to -= 1;
    if (to === from) while (to < rows.length - 1 && middle > middles[to + 1]) to += 1;
    rows.forEach((item, index) => {
      if (index === from) item.style.transform = `translateY(${shift}px)`;
      else item.style.transform = index >= to && index < from ? `translateY(${boxes[from].height}px)` : index <= to && index > from ? `translateY(${-boxes[from].height}px)` : "";
    });
  };
  const scroll = () => {
    const height = window.visualViewport?.height ?? window.innerHeight;
    const edge = Math.min(72, height / 5);
    const beyond = y < edge && y < startY ? y - edge : y > height - edge && y > startY ? y - (height - edge) : 0;
    if (beyond) {
      const before = window.scrollY;
      window.scrollBy(0, Math.sign(beyond) * Math.min(20, Math.ceil(Math.abs(beyond) / 4)));
      if (window.scrollY !== before) place();
    }
    frame = requestAnimationFrame(scroll);
  };
  const move = (next: globalThis.PointerEvent) => {
    if (next.pointerId !== pointer) return;
    y = next.clientY;
    if (!moving) {
      if (Math.abs(y - startY) < 5) return;
      moving = true;
      list.classList.add("is-reordering");
      row.classList.add("is-dragged");
      frame = requestAnimationFrame(scroll);
    }
    place();
  };
  const finish = (accept: boolean) => {
    cancelAnimationFrame(frame);
    handle.removeEventListener("pointermove", move);
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"] as const) handle.removeEventListener(name, end);
    window.removeEventListener("keydown", key, true);
    window.removeEventListener("blur", cancel);
    list.classList.remove("is-reordering");
    row.classList.remove("is-dragged");
    for (const item of rows) item.style.transform = "";
    if (accept && moving && to !== from) onDrop(from, to);
  };
  const end = (last: globalThis.PointerEvent) => { if (last.pointerId === pointer) finish(last.type === "pointerup"); };
  const cancel = () => finish(false);
  const key = (pressed: KeyboardEvent) => {
    if (pressed.key !== "Escape") return;
    pressed.preventDefault();
    pressed.stopPropagation();
    cancel();
  };
  handle.setPointerCapture(pointer);
  handle.addEventListener("pointermove", move);
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"] as const) handle.addEventListener(name, end);
  window.addEventListener("keydown", key, true);
  window.addEventListener("blur", cancel);
}
