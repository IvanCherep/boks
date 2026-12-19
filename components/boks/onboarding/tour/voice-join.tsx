"use client";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type FormEventHandler } from "react";
import { ArrowRight, ArrowLeft, Check, ChevronRight } from "lucide-react";
import type { UiLanguage } from "@/lib/i18n/ui-language";
import { defineMessages } from "@/lib/i18n/messages";
import { Ribbon } from "./voice-art";

export const joinWords = defineMessages(
  {
    account: "Your account",
    emailTitle: "Your email",
    emailAccent: "address",
    emailHelp: "We’ll send you a sign-in code. No password needed.",
    address: "Email",
    send: "Get a code",
    wait: "Just a moment…",
    guest: "Continue as a guest",
    codeTitle: "Check your",
    codeAccent: "inbox",
    codeHelp: "Enter the code we sent to",
    codeSpam: "No email yet? It can take a minute or two; look in Spam as well.",
    codeLabel: "Six-digit code",
    verify: "Sign in",
    edit: "Change email",
    resend: "Send again",
    again: (s: string) => "Resend in " + s,

    termsBefore: "By continuing, you accept the ",
    terms: "Terms",
    termsAfter: " and the ",
    privacy: "Privacy Policy",
    profile: "Your",
    profileAccent: "profile",
    avatar: "Portrait",
    initials: "Initials",
    firstName: "First name",
    lastName: "Last name",
    place: "City or town",
    note: "This is how readers will see you on boks.",
    save: "Save profile",
    failed: "Couldn’t save your profile. Try again.",
    out: "Sign out",
    ready: "You’re",
    readyAccent: "all set",
    read: "Go to the feed",

    savedHint: "Tap the heart on a poem or story to find it again under Liked.",
    previewCard: "Reader card",
  },
  {
    ru: {
      account: "Аккаунт boks",
      emailTitle: "Ваша",
      emailAccent: "почта",
      emailHelp: "Пришлём код для входа. Пароль не нужен.",
      address: "Электронная почта",
      send: "Получить код",
      wait: "Секунду…",
      guest: "Продолжить без регистрации",
      codeTitle: "Код из",
      codeAccent: "письма",
      codeHelp: "Введите код, который мы отправили на",
      codeSpam: "Письмо идёт минуту-другую. Если его нет, загляните в «Спам».",
      codeLabel: "Шестизначный код",
      verify: "Войти",
      edit: "Изменить почту",
      resend: "Отправить ещё раз",
      again: (s: string) => "Повторить через " + s,

      termsBefore: "Продолжая, вы принимаете ",
      terms: "Условия",
      termsAfter: " и ",
      privacy: "Политику конфиденциальности",
      profile: "Ваш",
      profileAccent: "профиль",
      avatar: "Аватар",
      initials: "Инициалы",
      firstName: "Имя",
      lastName: "Фамилия",
      place: "Населённый пункт",
      note: "Так вас увидят другие читатели на boks.",
      save: "Сохранить профиль",
      failed: "Не удалось сохранить профиль. Попробуйте ещё раз.",
      out: "Выйти",
      ready: "Профиль",
      readyAccent: "готов",
      read: "Перейти в ленту",

      savedHint: "Стихи и рассказы, которые вы отметите сердечком, появятся в разделе «Нравится».",
      previewCard: "Читательский билет",
    },
  },
);

function Letter({ sent }: { sent: boolean }) {
  const body = "M57 151 Q57 144 65 144 H455 Q463 144 463 151 V394 Q463 402 455 402 H65 Q57 402 57 394Z";
  const pocket = "M58 396L239 270Q260 255 281 270L462 396Q461 402 455 402H65Q59 402 58 396Z";
  const flap = "M57 149Q57 143 66 143H454Q463 143 463 149L283 285Q260 303 237 285Z";
  const wax =
    "M-44 4C-45-10-41-26-27-35Q-21-38-17-40C-6-47 13-45 23-40S35-28 40-20C46-11 45 7 40 18S28 39 14 41Q6 42 0 44C-7 45-15 42-23 39Q-40 32-44 4Z";
  const spark = "M0 -15Q1 -1 10 0Q1 1 0 15Q-1 1 -10 0Q-1 -1 0 -15Z";
  return (
    <div className="vj-mail" aria-hidden="true" data-sent={sent}>
      <svg viewBox="0 0 520 470" fill="none">
        <defs>
          <linearGradient id="post-face" x2=".35" y2="1">
            <stop stopColor="#fff8eb" />
            <stop offset=".45" stopColor="#eadfce" />
            <stop offset="1" stopColor="#b7a192" />
          </linearGradient>
          <linearGradient id="post-pocket" x1=".29" y1=".07" x2=".45" y2="1">
            <stop stopColor="#d8c1a5" />
            <stop offset=".58" stopColor="#fff8ec" />
            <stop offset="1" stopColor="#f2e6d3" />
          </linearGradient>
          <linearGradient id="post-fold" x1=".3" y1="0" x2=".51" y2="1">
            <stop stopColor="#fffef6" />
            <stop offset=".62" stopColor="#f7eee0" />
            <stop offset="1" stopColor="#fff9f1" />
          </linearGradient>
          <linearGradient id="post-inside" x2="0" y2="1">
            <stop stopColor="#f6eee3" />
            <stop offset=".42" stopColor="#e0c7b0" />
            <stop offset=".53" stopColor="#997e71" />
            <stop offset="1" stopColor="#564444" />
          </linearGradient>
          <linearGradient id="post-ivory" x1=".1" y1=".15" x2="0" y2="1">
            <stop stopColor="#fffffd" />
            <stop offset=".61" stopColor="#fff7e6" />
            <stop offset="1" stopColor="#e1c2a4" />
          </linearGradient>
          <radialGradient id="post-wax" cx=".36" cy=".19" r=".84">
            <stop stopColor="#ff9d73" />
            <stop offset=".32" stopColor="#ff4424" />
            <stop offset=".84" stopColor="#d02514" />
            <stop offset="1" stopColor="#8c1806" />
          </radialGradient>
          <linearGradient id="post-scarlet" x1=".5" y1="0" x2=".72" y2="1">
            <stop stopColor="#b91b05" />
            <stop offset=".45" stopColor="#f43a1e" />
            <stop offset="1" stopColor="#ff6541" />
          </linearGradient>
          <filter id="post-soft" x="-50%" y="-60%" width="200%" height="230%">
            <feGaussianBlur stdDeviation="13" />
          </filter>
          <filter id="post-crease" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3.5" />
          </filter>
          <pattern id="post-tooth" width="122" height="122" patternUnits="userSpaceOnUse">
            <image href="/voices/grain.svg" width="122" height="122" />
          </pattern>
          <clipPath id="post-trim">
            <path d={body} />
          </clipPath>
        </defs>
        <g className="vj-paths" stroke="#fff9f0" strokeWidth="1.12">
          {Array.from({ length: 13 }, (_, i) => (
            <ellipse
              key={i}
              cx="260"
              cy="252"
              rx={288 - i * 1.25}
              ry={76 + i * 4}
              transform={"rotate(" + (-22 + i * 2.25) + " 260 252)"}
              opacity={0.24 + i * 0.036}
            />
          ))}
        </g>
        <g className="vj-fold">
          <path d={body} transform="translate(1 18)" fill="#030626" opacity=".56" filter="url(#post-soft)" />
          <path d={body} fill="#a08067" transform="translate(0 3)" />
          <path d={body} fill="url(#post-inside)" />
          <g className="vj-lid">
            <path
              fill="url(#post-inside)"
              stroke="#f6e5cb"
              strokeWidth="2"
              d="M58 151L239 24Q260 9 281 24L462 151L260 298Z"
            />
            <path d="M70 146L239 31Q260 16 281 31L450 146" stroke="#fffaf0" strokeWidth="1.8" />
          </g>
          <g className="vj-paper">
            <rect
              x="84"
              y="46"
              width="352"
              height="250"
              rx="6"
              fill="#674944"
              opacity=".35"
              filter="url(#post-crease)"
            />
            <rect x="84" y="41" width="352" height="250" rx="6" fill="url(#post-ivory)" />
            <rect x="95" y="53" width="330" height="222" rx="2" stroke="#b27f43" strokeWidth="1.15" />
            <image href="/voices/wordmark.svg" x="118" y="76" width="100" height="46" />
            <path
              stroke="#836244"
              strokeWidth="3"
              opacity=".6"
              strokeLinecap="round"
              d="M119 149H296 M119 165H342 M144 181H284 M165 197H299"
            />
            <g transform="translate(358 107) rotate(9)">
              <rect
                x="-35"
                y="-40"
                width="70"
                height="80"
                fill="#17245d"
                stroke="#17245d"
                strokeWidth="5"
                strokeDasharray="3 3"
              />
              <rect x="-30" y="-35" width="60" height="70" stroke="#fff1ac" strokeWidth="1.2" />
              <circle cy="-4" r="20" fill="#ffdc37" />
              <path d="M-26 17L-3 22 23 13V21L-3 29-26 24Z M-26 11L-3 16 23 7V10L-3 19-26 14Z" fill="#fff7db" />
              <path d="M0-22Q0-6 12-5Q1-4 0 9Q-2-4-14-5Q-1-6 0-22Z" fill="#bb2a18" />
            </g>
            <g transform="translate(321 118) rotate(-12)" stroke="#56352a" opacity=".62" strokeWidth="1.5">
              <circle r="25" />
              <circle r="20" />
              <path d="M-23 -6 Q-45-14-58-7T-93-8 M-25 0 Q-45-8-58-1T-93-2 M-23 6 Q-45-2-58 5T-93 4" />
            </g>
          </g>
          <g clipPath="url(#post-trim)">
            <path d="M57 145L260 296L463 145V402H57Z" fill="url(#post-face)" />
            <path d="M57 145L260 296L463 145" stroke="#fffffb" strokeWidth="2.6" />
            <path
              d={pocket}
              fill="#86624f"
              transform="translate(0 -4)"
              opacity=".46"
              filter="url(#post-crease)"
            />
            <path d={pocket} fill="url(#post-pocket)" stroke="#fffff6" strokeWidth="1.5" />
            <g stroke="#b68051" opacity=".54" strokeWidth=".8">
              {Array.from({ length: 14 }, (_, i) => (
                <path
                  key={i}
                  d={"M45 " + (356 + i * 4) + " Q170 " + (449 - i * 7) + " 258 371 T484 " + (328 + i * 8)}
                />
              ))}
            </g>
            <g className="vj-flap">
              <path
                fill="#654839"
                opacity=".52"
                transform="translate(0 6)"
                filter="url(#post-crease)"
                d={flap}
              />
              <path fill="url(#post-fold)" stroke="#fffdf5" strokeWidth="2" d={flap} />
              <path d="M60 146L237 277Q260 294 283 277L460 146" stroke="#c29669" strokeWidth="1.5" />
              <path d="M61 144L237 274Q260 291 283 274L459 144" stroke="#fffefc" strokeWidth="1.5" />
            </g>
            <path d={body} fill="url(#post-tooth)" style={{ mixBlendMode: "multiply", opacity: 0.19 }} />
          </g>
          <g transform="translate(260 284)">
            <g className="vj-seal">
              <path
                d={wax}
                fill="#761304"
                opacity=".56"
                transform="translate(1 7)"
                filter="url(#post-crease)"
              />
              <path d={wax} fill="url(#post-wax)" stroke="#ae260f" />
              <path
                stroke="#ffb48a"
                strokeWidth="2.7"
                strokeLinecap="round"
                d="M-39-7Q-37-28-11-38 M-3-40L7-40"
              />
              <circle r="36" fill="#9f1f08" stroke="#ff6135" strokeWidth="2" />
              <circle r="33" fill="url(#post-scarlet)" stroke="#ffac68" strokeWidth="1.4" />
              <circle r="29" stroke="#ffe4ae" strokeWidth="1.45" strokeDasharray="1 4" opacity=".68" />
              <g transform="rotate(8)">
                <image
                  href="/voices/wordmark.svg"
                  x="-25"
                  y="-12"
                  width="50"
                  height="24"
                  style={{ filter: "brightness(0) invert(95%) sepia(27%)" }}
                />
              </g>
            </g>
          </g>
        </g>
        {[
          [37, 93, 1.2],
          [470, 86, 0.86],
          [485, 351, 1.1],
          [105, 435, 0.78],
          [70, 76, 0.55],
          [41, 363, 0.5],
          [397, 45, 0.5],
        ].map(([x, y, k], i) => (
          <path
            key={i}
            d={spark}
            fill="#fff6da"
            transform={"translate(" + x + " " + y + ") scale(" + k + ")"}
            className="vj-star"
            style={{ animationDelay: i * 0.31 + "s" }}
          />
        ))}
      </svg>
    </div>
  );
}

function Scene({
  language,
  stage,
  exit,
  action,
  children,
  art,
}: {
  language: UiLanguage;
  stage: string;
  exit?: () => void;
  action: string;
  children: ReactNode;
  art: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLDivElement>(null);
  // Before the first paint: a frame later the page underneath flashed through.
  useLayoutEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  useEffect(() => {
    const el = heading.current;
    el?.focus({ preventScroll: true });
    dialog.current?.scrollTo(0, 0);
  }, [stage]);
  return (
    <dialog
      ref={dialog}
      className="bv-dialog bv vj"
      lang={language}
      aria-label={joinWords[language].account}
      data-step={stage}
      onCancel={(e) => {
        e.preventDefault();
        if (stage !== "profile") exit?.();
      }}
      onKeyDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="vj-page">
        <header>
          <Ribbon />
          {exit && (
            <button type="button" className="vj-exit" onClick={exit}>
              {action}
              <ChevronRight />
            </button>
          )}
        </header>
        <div className="vj-grid">
          <div className="vj-art">{art}</div>
          <div className="vj-text" key={stage} ref={heading} tabIndex={-1}>
            {children}
          </div>
        </div>
      </div>
    </dialog>
  );
}

export type MailProps = {
  language: UiLanguage;
  email: string;
  setEmail: (v: string) => void;
  code: string;
  setCode: (v: string) => void;
  sent: boolean;
  busy: boolean;
  error: string;
  cooldown: string;
  submit: FormEventHandler<HTMLFormElement>;
  resend: () => void;
  edit: () => void;
  exit: () => void;
};
export function WelcomeMail({
  language,
  email,
  setEmail,
  code,
  setCode,
  sent,
  busy,
  error,
  cooldown,
  submit,
  resend,
  edit,
  exit,
}: MailProps) {
  const t = joinWords[language];
  return (
    <Scene
      language={language}
      stage={sent ? "code" : "mail"}
      exit={busy ? undefined : exit}
      action={t.guest}
      art={<Letter sent={sent} />}
    >
      <h1>
        {sent ? t.codeTitle : t.emailTitle} <em>{sent ? t.codeAccent : t.emailAccent}</em>
      </h1>
      <p>
        {sent ? (
          <>
            {t.codeHelp} <strong>{email}</strong>. {t.codeSpam}
          </>
        ) : (
          t.emailHelp
        )}
      </p>
      <form onSubmit={submit}>
        {!sent ? (
          <label className="vj-field">
            <span>{t.address}</span>
            <input
              name="email"
              id="boks-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="you@example.com"
              required
              value={email}
              disabled={busy}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
        ) : (
          <label className="vj-code">
            <input
              id="boks-email-code"
              type="text"
              aria-label={t.codeLabel}
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              disabled={busy}
            />
            {Array.from({ length: 6 }, (_, i) => (
              <span aria-hidden="true" data-current={code.length === i} key={i}>
                {code[i] ?? ""}
              </span>
            ))}
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="vj-primary" disabled={busy || (sent ? code.length !== 6 : !!cooldown)}>
          {busy ? t.wait : sent ? t.verify : cooldown ? t.again(cooldown) : t.send}
          <ArrowRight />
        </button>
        {sent ? (
          <div className="vj-links">
            <button type="button" disabled={busy} onClick={edit}>
              <ArrowLeft />
              {t.edit}
            </button>
            <button disabled={busy || !!cooldown} onClick={resend} type="button">
              {cooldown ? t.again(cooldown) : t.resend}
            </button>
          </div>
        ) : (
          <small>
            {t.termsBefore}
            <a href="/terms" target="_blank" rel="noreferrer">
              {t.terms}
            </a>
            {t.termsAfter}
            <a href="/privacy" target="_blank" rel="noreferrer">
              {t.privacy}
            </a>
            .
          </small>
        )}
      </form>
    </Scene>
  );
}

export type Look = { id: string; image: string; label: string };
export type Details = {
  firstName: string;
  lastName: string;
  place: string;
  avatar: string;
  handle: string;
};
type ProfileProps = {
  language: UiLanguage;
  initial: Details;
  avatars: Look[];
  save: (data: Details) => Promise<void>;
  exit: () => void;
  finish: () => void;
};
function Ticket({
  language,
  draft,
  photo,
  finished,
}: {
  language: UiLanguage;
  draft: Details;
  photo?: string;
  finished: boolean;
}) {
  const name = [draft.firstName, draft.lastName].filter(Boolean).join(" ") || "@" + draft.handle;
  const initials = (
    (draft.firstName[0] || "") + (draft.lastName[0] || "") ||
    draft.handle[0] ||
    "b"
  ).toUpperCase();
  return (
    <div className="vj-ticket" data-finished={finished} aria-hidden="true">
      <div className="vj-card">
        <svg className="vj-engrave" viewBox="0 0 480 300" fill="none" stroke="#c16826" strokeWidth=".7">
          {Array.from({ length: 24 }, (_, i) => (
            <path
              key={i}
              d={"M-20 " + (55 + i * 6) + " Q100 " + (284 - i * 9) + " 246 117 T500 " + (128 + i * 4)}
            />
          ))}
        </svg>
        <div className="vj-card-head">
          <img src="/voices/wordmark.svg" alt="" />
          <span>{joinWords[language].previewCard}</span>
        </div>
        <div className="vj-face">
          {photo ? <img alt="" src={photo} /> : initials}
        </div>
        <div className="vj-sign" data-long={name.length > 19}>
          {name}
        </div>
        <div className="vj-place">{draft.place}</div>
        {finished && (
          <i>
            <Check />
          </i>
        )}
      </div>
    </div>
  );
}
export function WelcomeProfile({ language, initial, avatars, save, exit, finish }: ProfileProps) {
  const t = joinWords[language],
    [draft, update] = useState(initial),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false),
    [finished, done] = useState(false);
  const change = (patch: Partial<Details>) => {
    // From the latest fields, not this render's: autofill writes several in one go.
    update((now) => ({ ...now, ...patch }));
    fail("");
  };
  function choices(list: Look[], title: string) {
    return (
      <fieldset className="vj-options vj-avatar">
        <legend>{title}</legend>
        <div>
          {list.map((item) => (
            <button
              key={item.id}
              aria-label={item.label}
              aria-pressed={draft.avatar === item.id}
              onClick={() => change({ avatar: item.id })}
              type="button"
            >
              {item.image ? (
                <img alt="" src={item.image} />
              ) : (
                (draft.firstName[0] || draft.handle[0] || "b").toUpperCase()
              )}
              {draft.avatar === item.id && (
                <i>
                  <Check />
                </i>
              )}
            </button>
          ))}
        </div>
      </fieldset>
    );
  }
  const field = (key: "firstName" | "lastName" | "place", label: string, autoComplete: string) => (
    <label className="vj-field">
      <span>{label}</span>
      <input
        type="text"
        autoComplete={autoComplete}
        name={key}
        required
        maxLength={key === "place" ? 80 : 40}
        value={draft[key]}
        onChange={(e) => change({ [key]: e.target.value })}
      />
    </label>
  );
  const submit: FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    fail("");
    try {
      await save(draft);
      done(true);
    } catch (err) {
      fail(err instanceof Error ? err.message : t.failed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Scene
      language={language}
      stage={finished ? "done" : "profile"}
      exit={finished || busy ? undefined : exit}
      action={t.out}
      art={
        <Ticket
          language={language}
          draft={draft}
          photo={avatars.find((a) => a.id === draft.avatar)?.image}
          finished={finished}
        />
      }
    >
      <h1>
        {finished ? t.ready : t.profile} <em>{finished ? t.readyAccent : t.profileAccent}</em>
      </h1>
      {finished ? (
        <>
          <p>{t.savedHint}</p>
          <button className="vj-primary" onClick={finish}>
            {t.read}
            <ArrowRight />
          </button>
        </>
      ) : (
        <>
          <p>{t.note}</p>
          <form onSubmit={submit}>
            <fieldset disabled={busy} className="vj-fields">
              <div className="vj-row">
                {field("firstName", t.firstName, "given-name")}
                {field("lastName", t.lastName, "family-name")}
              </div>
              {field("place", t.place, "address-level2")}
              {choices([{ id: "initials", label: t.initials, image: "" }, ...avatars], t.avatar)}
            </fieldset>
            {error && <p role="alert">{error}</p>}
            <button className="vj-primary" disabled={busy}>
              {busy ? t.wait : t.save}
              <ArrowRight />
            </button>
          </form>
        </>
      )}
    </Scene>
  );
}
