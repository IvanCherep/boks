"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/boks/supabase-client";
import { readableBoksError } from "@/lib/boks/errors";
import { defaultMaxMinutes, lengthChoices, minutesWord } from "@/lib/boks/author/length";

/*
 * «Длина работ» (`lib/boks/author/length.ts`, owner 2026-12-02): a Boks
 * Series lasts up to five minutes. On request the editors allow an author,
 * or one piece, more: up to fifteen. The pieces listed are the author's
 * unsent or waiting ones that are longer than five minutes or have an
 * allowance of their own. Russian only, like the rest of the team's author screens.
 */

type LengthPiece = { id: string; title: string; status: string; seconds: number; voiceMs: number | null; minutes: number | null };
type SpaceLength = { minutes: number | null; owned: boolean; pieces: LengthPiece[] };

async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const result = await supabase.rpc(name, args);
  if (result.error) throw result.error;
  return result.data as T;
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;

export function SpaceLengthPanel({ spaceId }: { spaceId: string }) {
  const [state, setState] = useState<SpaceLength | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    call<SpaceLength>("studio_space_length", { p_space_id: spaceId }).then(setState, () => setState(null));
  }, [spaceId]);
  useEffect(load, [load]);

  async function set(bokId: string | null, minutes: number | null) {
    setBusy(true);
    setNote("");
    try {
      setState(await call<SpaceLength>("studio_set_length_limit", { p_space_id: spaceId, p_bok_id: bokId, p_minutes: minutes }));
      setNote("Сохранено.");
    } catch (error) {
      setNote(readableBoksError(error, "Не получилось.", "ru"));
    } finally {
      setBusy(false);
    }
  }

  if (!state) return null;
  const authorMinutes = state.minutes ?? defaultMaxMinutes;
  return (
    <section className="asp-card abil">
      <header className="asp-card__head"><h2>Длина работ</h2></header>
      <p className="aag-small">
        Серия boks длится до {minutesWord(defaultMaxMinutes)}: стихотворение целиком, из прозы фрагмент. Больше разрешаем только по просьбе автора.
      </p>
      <div className="abil-choice" role="radiogroup" aria-label="Длина работ автора">
        {lengthChoices.map((minutes) => (
          <label key={minutes}>
            <input type="radio" name={`length-${spaceId}`} checked={authorMinutes === minutes} disabled={busy} onChange={() => void set(null, minutes)} />
            <span>
              <strong>До {minutesWord(minutes)}{minutes === defaultMaxMinutes ? " (обычно)" : ""}</strong>
              <small>{minutes === defaultMaxMinutes ? "Для всех авторов по умолчанию." : "Для всех работ этого автора."}</small>
            </span>
          </label>
        ))}
      </div>
      {state.pieces.length ? (
        <ul className="alen-list">
          {state.pieces.map((piece) => (
            <li key={piece.id}>
              <span>
                <strong>{piece.title || "Без названия"}</strong>
                <small>
                  текст ≈ {clock(piece.seconds)}
                  {piece.voiceMs ? ` · запись ${clock(piece.voiceMs / 1000)}` : ""}
                </small>
              </span>
              <select
                value={piece.minutes ?? ""}
                disabled={busy}
                aria-label={`Длина для «${piece.title || "Без названия"}»`}
                onChange={(event) => void set(piece.id, event.target.value ? Number(event.target.value) : null)}
              >
                <option value="">как у автора ({authorMinutes} мин)</option>
                {lengthChoices.map((minutes) => (
                  <option key={minutes} value={minutes}>до {minutes} мин</option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      ) : state.owned ? (
        <p className="aag-small">Работ длиннее {minutesWord(defaultMaxMinutes)} у автора сейчас нет.</p>
      ) : null}
      {note && <p className="aag-small" role="status">{note}</p>}
    </section>
  );
}
