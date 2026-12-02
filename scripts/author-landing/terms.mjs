#!/usr/bin/env node
/*
 * Brings the page for authors in line with the author contract (2026-11-27).
 *
 *   node scripts/author-landing/terms.mjs
 *
 * Run it after every scripts/author-landing/import.mjs: the designers' copy
 * still carries the old offer (a 30 000 ₽ page without conditions, a free
 * joint launch for 15 000 views, five Series for 10 000 ₽, authors' own
 * pictures, a Series "in about a minute"). The contract says: «Совместный
 * запуск» is a talk about individual terms (exclusive publication, authors
 * with a large audience; no price and no views target), «Кабинет автора»
 * 30 000 ₽ a year with a link to every Series in the author's social media,
 * «Кабинет автора без продвижения» 500 000 ₽ without it (behind a «?», why-share.js);
 * up to 12 Series a year, 1 to 5 of them at the start;
 * the author reads, the editors make the pictures, the author publishes;
 * every Series lasts up to five minutes, prose comes as a passage (2026-12-02).
 *
 * It rewrites the copy objects inside landing.js (both languages), then
 * renders index.html again from that script, so the two never disagree.
 * Each change must find its target; a moved text fails here, not on the site.
 * It can run again on its own output (the appended «?» files are replaced).
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createHash } from "node:crypto";

const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const dir = path.join(repo, "public", "author-landing");
const jsFile = path.join(dir, "landing.js");
const cssFile = path.join(dir, "landing.css");
const htmlFile = path.join(dir, "index.html");
let js = fs.readFileSync(jsFile, "utf8");

const studio = {
  ru: [
    "Авторская страница tryboks.com/@имя и кабинет автора",
    "До 12 Boks Series за год, из них от 1 до 5 на старте",
    "Каждая Series до 5\u00a0минут: стихотворение целиком или фрагмент прозы",
    "Ваш голос: запись с суфлёром в кабинете или свой файл",
    "Иллюстрации и звук к каждому выпуску делает редакция",
    "Готовый выпуск вы смотрите первым и публикуете сами",
    "Публикации в общей ленте boks после стандартной проверки",
    "Поддержка: обычно отвечаем в течение рабочего дня",
  ],
  en: [
    "An author’s page at tryboks.com/@name and an author’s studio",
    "Up to 12 Boks Series a year, 1 to 5 of them to start with",
    "Every Series up to 5\u00a0minutes: a whole poem or a passage of prose",
    "Your voice: record with the teleprompter in the studio or send your own file",
    "The editors make the illustrations and sound for every edition",
    "You see each edition first and publish it yourself",
    "Publication in the main boks feed, subject to the standard review",
    "Support: we usually reply within one working day",
  ],
};
const copy = {
  ru: {
    plans: [
      {
        number: "01", id: "launch", label: "ИНДИВИДУАЛЬНЫЕ УСЛОВИЯ", title: "Совместный запуск", price: "Обсудим", period: "условия под ваш случай",
        promotion: "Расскажите, как вы видите наше сотрудничество. Возможно, у вас есть свои условия или идея, которой нет в обычном тарифе.",
        items: [
          "Эксклюзивная публикация ваших произведений на boks",
          "Авторы с большой аудиторией и узнаваемым именем",
          "Совместные проекты и особые форматы, в том числе выпуски длиннее 5\u00a0минут",
          "Каждое предложение редакция рассматривает индивидуально",
        ],
        cta: "Рассказать о сотрудничестве",
      },
      {
        number: "02", id: "author", title: "Кабинет автора", oldPrice: "50 000 ₽", price: "30 000 ₽", period: "за год, специальные условия до 1 января 2027",
        promotion: "Подходит, если вы только собираете аудиторию и хотите, чтобы выпуски помогали вам её растить.",
        items: [...studio.ru, "Условие: ссылка на каждую вышедшую Series в ваших соцсетях"],
        cta: "Оставить заявку",
      },
    ],
    principle: { title: "Права остаются у вас", body: "Мы получаем только право показывать ваши произведения на boks. Любое из них можно снять в любой момент." },
    short: {
      about: "Каждый выпуск длится не дольше пяти минут: столько читатель готов слушать, не отвлекаясь. Стихотворение звучит целиком, а из большой прозы мы выбираем фрагмент, после которого хочется найти книгу. Текст доходит до читателя через зрение и слух, а из одного произведения легко перейти к другим, подписаться на автора и ответить ему. Это больше, чем «прочитал и поставил лайк», и таким выпуском делятся куда охотнее, чем постом в ленте.",
      texts: "Стихи, рассказы и фрагменты прозы, каждый до 5\u00a0минут чтения. Нет записей? Прочитайте текст с суфлёра прямо с телефона.",
    },
    publication: "Редакция готовит Boks Series, вы проверяете её и публикуете. Выпуск выходит в общую ленту boks и попадает к новым читателям.",
    benefit: "Ваш голос рядом с текстом: выпуски с иллюстрациями редакции.",
    series: {
      body: "Нет видео и студии? Читайте текст с суфлёра на весь экран, своим голосом, прямо с телефона, или пришлите готовую запись. Редакция boks сверит каждое слово с записью, нарисует иллюстрации и соберёт выпуск, в котором слова появляются ровно тогда, когда вы их произносите.",
      steps: ["Стихотворение, рассказ или фрагмент прозы до 5\u00a0минут.", "Читайте с суфлёра в своём темпе или пришлите свой файл.", "Иллюстрации в стиле boks по вашим строкам рисует редакция.", "Готовый выпуск вы смотрите первым и публикуете сами."],
      pictures: "Картинки",
      note: "Выпуск длится до 5\u00a0минут. Входит в кабинет автора.",
    },
    interests: ["Совместный запуск", "Кабинет автора", "Кабинет автора без продвижения", "Пока не знаю"],
  },
  en: {
    plans: [
      {
        number: "01", id: "launch", label: "INDIVIDUAL TERMS", title: "Joint launch", price: "Let’s talk", period: "terms for your case",
        promotion: "Tell us how you see our collaboration. Perhaps you have terms of your own or an idea the standard plan does not cover.",
        items: [
          "Exclusive publication of your works on boks",
          "Authors with a large audience and a known name",
          "Joint projects and special formats, including editions longer than 5\u00a0minutes",
          "The editors consider each proposal individually",
        ],
        cta: "Tell us about it",
      },
      {
        number: "02", id: "author", title: "Author’s studio", oldPrice: "50,000 ₽", price: "30,000 ₽", period: "per year, special terms until 1 January 2027",
        promotion: "For you if you are still building an audience and want the editions to help it grow.",
        items: [...studio.en, "Condition: a link to every published Series on your social media"],
        cta: "Apply",
      },
    ],
    principle: { title: "Your rights stay with you", body: "We only receive the right to show your works on boks. You can take any of them down at any time." },
    short: {
      about: "Every edition lasts five minutes at most: as long as a reader will listen without looking away. A poem is heard in full; from longer prose we choose a passage that makes you want to find the book. A text reaches its reader through sight and sound. From one work, it is easy to discover others, follow the author and reply to them. This is more than “read it and liked it”, and people are much more inclined to share an edition like this than a post in their feed.",
      texts: "Poems, stories and passages of prose, each up to 5\u00a0minutes of reading. No recordings? Read the text from the teleprompter on your phone.",
    },
    publication: "The editors prepare a Boks Series, you check it and publish it. The edition goes out to the main boks feed and reaches new readers.",
    benefit: "Your voice next to the text: editions illustrated by the editors.",
    series: {
      body: "No video or studio? Read from a full-screen teleprompter in your own voice, right on your phone, or send a recording you already have. The boks editors align every word with the recording, draw the illustrations and put together an edition in which the words appear exactly when you say them.",
      steps: ["A poem, a story or a passage of prose, up to 5\u00a0minutes.", "Read from the teleprompter at your own pace, or send your own file.", "The editors draw illustrations in the boks style from your lines.", "You see the finished edition first and publish it yourself."],
      pictures: "Pictures",
      note: "An edition lasts up to 5\u00a0minutes. Included in the author’s studio.",
    },
    interests: ["Joint launch", "Author’s studio", "Author’s studio without promotion", "Not sure yet"],
  },
};

/** The end of the JS value that starts at `from` (an object or an array), skipping strings, template literals and comments are not expected in a data literal. */
function valueEnd(text, from) {
  let depth = 0;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'" || c === "`") {
      for (i++; text[i] !== c; i++) if (text[i] === "\\") i++;
      continue;
    }
    if (c === "{" || c === "[") depth++;
    else if (c === "}" || c === "]") { depth--; if (depth === 0) return i + 1; }
  }
  throw new Error("unbalanced value");
}
/** Plain ASCII, as esbuild writes it. */
const literal = (value) => JSON.stringify(value).replace(/[\u0080-￿]/g, (c) => {
  const n = c.charCodeAt(0);
  return n < 256 ? `\\x${n.toString(16).toUpperCase().padStart(2, "0")}` : `\\u${n.toString(16).toUpperCase().padStart(4, "0")}`;
});
const evaluate = (source) => vm.runInNewContext(`(${source})`);

/** Replace every `key:{...}` whose value passes `test`, with `change(value, language)`. Must change exactly `expected` of them. */
function rewrite(key, test, change, expected = 2) {
  let done = 0;
  let at = 0;
  for (;;) {
    const found = js.indexOf(`${key}:`, at);
    if (found < 0) break;
    const start = found + key.length + 1;
    if (js[start] !== "{" && js[start] !== "[") { at = start; continue; }
    const end = valueEnd(js, start);
    let value;
    try { value = evaluate(js.slice(start, end)); } catch { at = start; continue; }
    const language = test(value);
    if (!language) { at = start; continue; }
    const next = literal(change(value, language));
    js = js.slice(0, start) + next + js.slice(end);
    at = start + next.length;
    done++;
  }
  if (done !== expected) throw new Error(`${key}: changed ${done}, expected ${expected}`);
}

// Conditions: two plans instead of three.
rewrite("pricing", (v) => (Array.isArray(v.plans) ? (/[а-я]/.test(v.title) ? "ru" : "en") : null), (v, l) => ({ ...v, plans: copy[l].plans }));

// Selection, point 04: the free entry for 15 000 views is gone; say what the licence is instead.
rewrite("selection", (v) => (Array.isArray(v.items) && v.items.length === 4 ? (/[а-я]/.test(v.title) ? "ru" : "en") : null), (v, l) => {
  const items = [...v.items];
  items[3] = { ...items[3], ...copy[l].principle };
  return { ...v, items };
});

// The author's path, step 04.
rewrite("journey", (v) => {
  const steps = Object.values(v).find(Array.isArray);
  return steps && steps.some((s) => s && s.number === "04") ? (/[а-я]/.test(JSON.stringify(steps[3])) ? "ru" : "en") : null;
}, (v, l) => {
  const key = Object.keys(v).find((k) => Array.isArray(v[k]) && v[k].some((s) => s && s.number === "04"));
  return { ...v, [key]: v[key].map((s) => (s.number === "04" ? { ...s, body: copy[l].publication } : s.number === "03" ? { ...s, body: copy[l].short.texts } : s)) };
});

// What the author gets: the teleprompter card.
rewrite("benefits", (v) => (JSON.stringify(v).includes("Boks Series") ? (/[а-я]/.test(JSON.stringify(v)) ? "ru" : "en") : null), (v, l) => {
  const fix = (x) => (Array.isArray(x) ? x.map(fix) : x && typeof x === "object"
    ? (typeof x.title === "string" && /^Boks Series (с суфлёром|with a teleprompter)$/.test(x.title) ? { ...x, body: copy[l].benefit } : Object.fromEntries(Object.entries(x).map(([k, y]) => [k, fix(y)])))
    : x);
  const next = fix(v);
  if (!/Boks Series (с суфлёром|with a teleprompter)/.test(JSON.stringify(v))) throw new Error("benefits: no teleprompter card");
  return next;
});

// Boks Series with a teleprompter.
rewrite("series", (v) => (Array.isArray(v.steps) && v.steps.length === 4 ? (/[а-я]/.test(v.title) ? "ru" : "en") : null), (v, l) => ({
  ...v,
  body: copy[l].series.body,
  note: copy[l].series.note,
  steps: v.steps.map((s, i) => ({ ...s, body: copy[l].series.steps[i], ...(i === 2 ? { title: copy[l].series.pictures } : {}) })),
}));

// Short format (2026-12-02): a Boks Series lasts up to five minutes; from longer prose, a passage.
rewrite("about", (v) => (Array.isArray(v.paragraphs) && v.paragraphs.length === 2 ? (/[а-я]/.test(v.title) ? "ru" : "en") : null), (v, l) => ({
  ...v,
  paragraphs: [v.paragraphs[0], copy[l].short.about],
}));

// The application form: what the author is interested in.
rewrite("application", (v) => (Array.isArray(v.interests) ? (/[а-я]/.test(v.title) ? "ru" : "en") : null), (v, l) => ({ ...v, interests: copy[l].interests, defaultInterest: copy[l].interests.at(-1) }));

/** A plain text replacement that must match exactly once. */
function once(from, to) {
  const n = js.split(from).length - 1;
  if (n === 0 && js.split(to).length - 1 === 1) return; // already done by an earlier run
  if (n !== 1) throw new Error(`expected one ${from}, found ${n}`);
  js = js.replace(from, to);
}
// The teleprompter demo counts against the five minutes: «00:07 / 05:00».
once('<time data-recorder-time>00:01</time>', '<time data-recorder-time>00:01 / 05:00</time>');
once('x=`00:${String(o).padStart(2,"0")}`;', 'x=`00:${String(o).padStart(2,"0")} / 05:00`;');
// «Совместный» comes first; the radio values follow the new interests (bridge.js maps author→page, launch→launch).
once("{author:0,launch:1,series:2}", "{launch:0,author:1,nopromo:2}");
once('["author","series","launch","unsure"]', '["launch","author","nopromo","unsure"]');
// bridge.js inside the bundle: the third offer has its own value in the applications.
once('{author:"page",series:"series",launch:"launch",unsure:"unsure"}', '{author:"page",nopromo:"page_no_promotion",series:"series",launch:"launch",unsure:"unsure"}');

// Contact by email only (2026-11-28): the team answers applications and questions from info@tryboks.com,
// and a Telegram or VK handle is often unreachable. Both forms ask for an email and check its shape.
const inner = (value) => literal(value).slice(1, -1);
for (const [from, to] of [
  ["ССЫЛКА, ЧТОБЫ С ВАМИ СВЯЗАТЬСЯ", "ЭЛЕКТРОННАЯ ПОЧТА ДЛЯ СВЯЗИ"],
  ["Telegram, VK, почта или другая соцсеть", "name@mail.ru"],
  ["КУДА ОТВЕТИТЬ", "ВАША ПОЧТА"],
  ["Telegram, VK или почта", "name@mail.ru"],
  ["Ответим туда, куда укажете, обычно", "Ответим на почту, обычно"],
  ["A LINK WHERE WE CAN CONTACT YOU", "YOUR EMAIL"],
  ["Telegram, VK, email or another social network", "name@example.com"],
  ["WHERE TO REPLY", "YOUR EMAIL"],
  ["Telegram, VK or email", "name@example.com"],
  ["We will reply wherever you specify, usually", "We will reply by email, usually"],
  ["где ваши читатели. Ответим в течение двух рабочих дней.", "где ваши читатели. Ответим на почту в течение двух рабочих дней."],
  ["where your readers are. We will reply within two working days.", "where your readers are. We will reply by email within two working days."],
  ["по контакту, который вы оставили", "на почту, которую вы оставили"],
  ["through the contact you left", "by email"],
]) {
  // Copy text: every occurrence changes; a text found in neither form means the designers moved it.
  if (js.includes(inner(from))) js = js.split(inner(from)).join(inner(to));
  else if (!js.includes(inner(to))) throw new Error(`expected ${from}`);
}
const emailInput = 'type="email" inputmode="email" autocomplete="email" pattern="[^@ ]+@[^@ ]+[.][^@ ]+"';
once('<input name="contact" placeholder="${e(g[1].placeholder)}" required maxlength="300">', `<input name="contact" ${emailInput} title="\${e(g[1].placeholder)}" placeholder="\${e(g[1].placeholder)}" required maxlength="200">`);
once('<input name="replyContact" placeholder="${e(i.question.contactPlaceholder)}" maxlength="300" required>', `<input name="replyContact" ${emailInput} title="\${e(i.question.contactPlaceholder)}" placeholder="\${e(i.question.contactPlaceholder)}" maxlength="200" required>`);

// A wrong address gets a hint in the page's language, not the browser's own English line.
const ruRequired = `required:${literal("Заполните это поле")},`;
once(ruRequired, `${ruRequired}email:${literal("Укажите адрес почты, например name@mail.ru")},`);
once('required:"Please fill in this field",', 'required:"Please fill in this field",email:"Enter an email address, for example name@example.com",');
const badEmail = (v) => `${v}.type==="email"&&(${v}.validity.typeMismatch||${v}.validity.patternMismatch)`;
once('x.validity.valueMissing&&x.setCustomValidity(m().ui.required)', `(x.validity.valueMissing?x.setCustomValidity(m().ui.required):${badEmail("x")}&&x.setCustomValidity(m().ui.email))`);
once('x.setCustomValidity(T?m().ui.required:"")}return o.reportValidity()', `x.setCustomValidity(""),x.setCustomValidity(T?m().ui.required:${badEmail("x")}?m().ui.email:"")}return o.reportValidity()`);
once('L.setCustomValidity(L.value.trim()?"":window.BoksAuthorCopy?.[p()]?.ui?.required||"")', `(L.setCustomValidity(""),L.setCustomValidity(L.value.trim()?(${badEmail("L")}?window.BoksAuthorCopy?.[p()]?.ui?.email||"":""):window.BoksAuthorCopy?.[p()]?.ui?.required||""))`);

// The plan without the condition lives behind a «?» on «Кабинет автора» (why-share.js), not in a card.
const whyShare = fs.readFileSync(path.join(repo, "scripts", "author-landing", "why-share.js"), "utf8");
const whyAt = js.indexOf("\n/*\n * boks: the «?» next to the sharing condition");
js = (whyAt < 0 ? js : js.slice(0, whyAt)) + "\n" + whyShare;
fs.writeFileSync(jsFile, js);

const whyCss = fs.readFileSync(path.join(repo, "scripts", "author-landing", "why-share.css"), "utf8");
const baseCss = fs.readFileSync(cssFile, "utf8");
const cssAt = baseCss.indexOf("\n/* boks: the «?» on the sharing condition");
const css = (cssAt < 0 ? baseCss : baseCss.slice(0, cssAt)) + "\n" + whyCss;
fs.writeFileSync(cssFile, css);

// index.html: rendered again in Russian from the changed script.
const sandbox = { window: {}, defineMessages: (x) => x };
vm.createContext(sandbox);
try { vm.runInContext(js, sandbox); } catch { /* stops at the first DOM call; the renderer and the copy are defined by then */ }
const html = sandbox.window.BoksAuthorRender(sandbox.window.BoksAuthorCopy.ru);
const page = fs.readFileSync(htmlFile, "utf8");
const a = page.indexOf('<div id="app">') + '<div id="app">'.length;
const b = page.lastIndexOf("</div><script>");
// A new address for the changed files, so no cached copy outlives them (as import.mjs does).
const version = createHash("sha256").update(js + css).digest("hex").slice(0, 12);
const versionFile = path.join(repo, "components", "boks", "author-landing", "landing-version.ts");
const previous = fs.readFileSync(versionFile, "utf8").match(/authorLandingVersion = "([0-9a-f]+)"/)[1];
fs.writeFileSync(htmlFile, (page.slice(0, a) + html + page.slice(b)).split(`?v=${previous}`).join(`?v=${version}`));
fs.writeFileSync(versionFile, fs.readFileSync(versionFile, "utf8").replace(previous, version));

for (const gone of ["45 000", "Пять Boks Series", "Свои или", "Примерно через минуту", "в подарок"]) {
  if (html.includes(gone)) throw new Error(`index.html still says ${gone}`);
}
console.log("The page for authors now follows the contract.");
