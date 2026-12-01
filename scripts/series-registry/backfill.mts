/**
 * Fills `public.series` (migration 20261201200000) from the three places a
 * Series is known today, and writes the SQL outside this public repository:
 *
 *   npx tsx --tsconfig tsconfig.json scripts/series-registry/backfill.mts [out.sql]
 *   npx tsx --tsconfig tsconfig.json scripts/series-registry/backfill.mts --check
 *
 * `--check` writes nothing: it compares the registry in production with what
 * the three places say now and exits 1 on any difference (a Series missing,
 * left over, or in another state).
 *
 * 1. The registry itself, for what used to be registered in code (classics,
 *    «Лев и собачка», Прохоров, Мальо-Субботина): written only there since
 *    2026-12-02.
 * 2. The database: `author_space_works.series_piece` - authors who publish
 *    from their own page.
 * 3. The server's /opt/boks/link-only folders: everything else, which opens
 *    only by its link.
 *
 * The SQL is idempotent (`on conflict (storage, storage_key) do update`), so
 * it can be run again after a new Series appears. It names unpublished
 * pieces' links, so it goes to ~/boks-secrets, never into git.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { sandboxOnlyPoems } from "@/components/boks/poetry/poems";
import type { PoemManifest } from "@/lib/boks/poetry/manifest";

const host = process.env.BOKS_HOST ?? "boks-app";
const check = process.argv.includes("--check");
const out = process.argv.slice(2).find((arg) => !arg.startsWith("--")) ?? `${process.env.HOME}/boks-secrets/series-registry/backfill-${new Date().toISOString().slice(0, 10)}.sql`;

// The local stack instead of production: BOKS_DB_CONTAINER=supabase_db_fd and
// BOKS_LINK_ONLY_DIR=<a copy of the server's link-only folder>.
const localDb = process.env.BOKS_DB_CONTAINER;
const localFolders = process.env.BOKS_LINK_ONLY_DIR;
const linkOnlyDir = localFolders ?? "/opt/boks/link-only";

function remote(script: string, input?: string) {
  if (localFolders) return execFileSync("bash", ["-c", script], { input, encoding: "utf8", stdio: ["pipe", "pipe", "ignore"], maxBuffer: 64 << 20 });
  return execFileSync("ssh", [host, script], { input, encoding: "utf8", stdio: ["pipe", "pipe", "ignore"], maxBuffer: 64 << 20 });
}
function sql(query: string): Record<string, string>[] {
  const input = `copy (${query}) to stdout with (format csv, header);`;
  const csv = localDb
    ? execFileSync("docker", ["exec", "-i", localDb, "psql", "-U", "postgres", "-d", "postgres", "-q", "-v", "ON_ERROR_STOP=1"], { input, encoding: "utf8", maxBuffer: 64 << 20 })
    : remote("cd /opt/boks && docker compose exec -T db psql -U supabase_admin -d postgres -q -v ON_ERROR_STOP=1", input);
  const rows = parseCsv(csv);
  const [head = [], ...body] = rows;
  return body.map((cells) => Object.fromEntries(head.map((name, i) => [name, cells[i] ?? ""])));
}
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

type Row = {
  bok_id: string | null;
  format: "poem" | "cinema";
  storage: "public" | "link-only";
  storage_key: string;
  state: "draft" | "link" | "published" | "hidden" | "withdrawn";
  language: string;
  title: string;
  author_name: string;
  author_space_id: string | null;
  duration_seconds: number | null;
  scenes: number | null;
  moments: number | null;
  premiered_on: string | null;
  cover: string | null;
  cover_focus: string | null;
  note: string | null;
};

function locate(manifest: string): Pick<Row, "storage" | "storage_key"> {
  const linkOnly = /^\/l\/([A-Za-z0-9_-]{22,64})\/f\/manifest\.json$/.exec(manifest);
  if (linkOnly) return { storage: "link-only", storage_key: linkOnly[1] };
  const inPublic = /^\/(poetry\/[a-z0-9-]+)\/manifest\.json$/.exec(manifest);
  if (inPublic) return { storage: "public", storage_key: inPublic[1] };
  throw new Error(`unknown manifest address ${manifest}`);
}

const rows = new Map<string, Row>();
const put = (row: Row) => {
  const key = `${row.storage}:${row.storage_key}`;
  if (!rows.has(key)) rows.set(key, row);
};

// 1. The registry's own: the pieces that were registered in code until
// 2026-12-02 (classics, «Лев и собачка», Прохоров, Мальо-Субботина). Since
// then the registry is the only place they are written, so they are taken as
// they stand; their files must exist.
const own = sql(`
  select coalesce(bok_id::text, '') as bok_id, format, storage, storage_key, state, language, title, author_name,
         coalesce(author_space_id::text, '') as author_space_id, coalesce(duration_seconds::text, '') as duration_seconds,
         coalesce(scenes::text, '') as scenes, coalesce(moments::text, '') as moments, coalesce(premiered_on::text, '') as premiered_on,
         coalesce(cover, '') as cover, coalesce(cover_focus, '') as cover_focus, coalesce(note, '') as note
  from public.series
  where storage = 'public' or note like 'registered in code%'`);
const number = (value: string) => (value === "" ? null : Number(value));
for (const row of own) {
  if (row.storage === "public" && row.format === "poem" && !existsSync(`public/${row.storage_key}/manifest.json`)) {
    throw new Error(`${row.title}: no public/${row.storage_key}/manifest.json`);
  }
  put({
    bok_id: row.bok_id || null, format: row.format as Row["format"], storage: row.storage as Row["storage"], storage_key: row.storage_key,
    state: row.state as Row["state"], language: row.language, title: row.title, author_name: row.author_name,
    author_space_id: row.author_space_id || null, duration_seconds: number(row.duration_seconds), scenes: number(row.scenes),
    moments: number(row.moments), premiered_on: row.premiered_on || null, cover: row.cover || null, cover_focus: row.cover_focus || null,
    note: row.note || null,
  });
}
for (const manifest of sandboxOnlyPoems) {
  const where = locate(manifest);
  if (![...rows.values()].some((row) => row.storage === where.storage && row.storage_key === where.storage_key)) {
    const poem = JSON.parse(readFileSync(`public/${where.storage_key}/manifest.json`, "utf8")) as PoemManifest;
    put({
      bok_id: null, format: "poem", ...where, state: "draft", language: poem.language || "ru",
      title: poem.title, author_name: poem.author, author_space_id: null,
      duration_seconds: Math.round(poem.durationMs / 1000), scenes: poem.scenes.length, moments: 0,
      premiered_on: null, cover: null, cover_focus: null, note: "admin sandbox only, no bok",
    });
  }
}

// 2. The database: an author's page. On the shelf exactly when
// get_boks_series_shelf_authors() would return it.
const works = sql(`
  select w.series_piece as token, w.bok_id, w.space_id, w.status as work_status, w.title as work_title,
         coalesce(w.series_card, '{}'::jsonb)::text as card,
         to_char(coalesce(w.published_at, b.created_at) at time zone 'UTC', 'YYYY-MM-DD') as published_on,
         b.title as bok_title, coalesce(nullif(btrim(b.author_name), ''), s.name, p.handle) as author,
         coalesce(nullif(b.language, ''), 'ru') as language,
         (w.status = 'published' and pb.id is not null and b.author_user_id = s.owner_user_id
          and s.series_shelf and s.status = 'published' and s.kind = 'author'
          and p.handle is not null and p.banned_at is null) as on_shelf
  from public.author_space_works w
  join public.author_spaces s on s.id = w.space_id
  left join public.user_profiles p on p.user_id = s.owner_user_id
  left join public.reels b on b.id = w.bok_id
  left join public.published_boks pb on pb.id = w.bok_id
  where w.series_piece is not null`);
for (const work of works) {
  const card = JSON.parse(work.card || "{}") as { seconds?: number; scenes?: number; moments?: number; focus?: string };
  const key = `link-only:${work.token}`;
  const known = rows.get(key);
  if (known) { known.author_space_id = work.space_id; continue; }
  put({
    bok_id: work.bok_id || null, format: "poem", storage: "link-only", storage_key: work.token,
    state: work.on_shelf === "t" ? "published" : "link",
    language: work.language, title: work.bok_title || work.work_title, author_name: work.author,
    author_space_id: work.space_id,
    duration_seconds: card.seconds ?? null, scenes: card.scenes ?? null, moments: card.moments ?? null,
    premiered_on: work.on_shelf === "t" ? work.published_on : null,
    cover: `/l/${work.token}/f/cover.webp`,
    cover_focus: typeof card.focus === "string" && /^[0-9. %a-z-]{1,40}$/i.test(card.focus) ? card.focus : null,
    note: work.on_shelf === "t" ? "published by the author from their page" : `author page work, ${work.work_status}`,
  });
}

// 3. Every other folder on the server: opens by its link only.
const folders = JSON.parse(remote(`python3 - <<'PY'
import json, glob, os
out = []
for f in sorted(glob.glob('${linkOnlyDir}/*/manifest.json')):
    if f.split('/')[-2].startswith('classic_'): continue  # the golden frames' copies of public/poetry
    m = json.load(open(f))
    out.append(dict(token=f.split('/')[-2], title=m.get('title', ''), author=m.get('author', ''),
                    language=m.get('language', 'ru'), ms=m.get('durationMs'), scenes=len(m.get('scenes', []))))
print(json.dumps(out))
PY`)) as { token: string; title: string; author: string; language: string; ms: number | null; scenes: number }[];
const onDisk = new Set(folders.map((folder) => folder.token));
for (const folder of folders) {
  put({
    bok_id: null, format: "poem", storage: "link-only", storage_key: folder.token, state: "link",
    language: /^[a-z]{2,3}$/.test(folder.language) ? folder.language : "ru",
    title: folder.title || "(untitled)", author_name: folder.author || "(unknown)", author_space_id: null,
    duration_seconds: folder.ms ? Math.round(folder.ms / 1000) : null, scenes: folder.scenes, moments: 0,
    premiered_on: null, cover: `/l/${folder.token}/f/cover.webp`, cover_focus: null,
    note: "a folder on the server only: a demo, a review copy or an earlier version",
  });
}
// Every link-only row has its folder.
for (const row of rows.values()) {
  if (row.storage === "link-only" && !onDisk.has(row.storage_key)) {
    if (!localFolders) throw new Error(`no folder for ${row.title} (${row.storage_key})`);
    console.warn(`no local folder for ${row.title} (${row.storage_key})`);
  }
}

// The local stack holds only part of production's boks: a Series whose bok is
// not there is kept by its link only.
if (localDb) {
  const present = new Set(sql("select id::text as id from public.reels").map((row) => row.id));
  for (const row of rows.values()) {
    if (row.bok_id && !present.has(row.bok_id)) Object.assign(row, { bok_id: null, state: "link", premiered_on: null, note: "local stack: its bok is not here" });
  }
}

if (check) {
  const registry = sql(`select storage, storage_key, state, coalesce(bok_id::text, '') as bok_id, title, author_name, language,
    coalesce(cover, '') as cover, coalesce(cover_focus, '') as cover_focus, coalesce(duration_seconds::text, '') as duration_seconds,
    coalesce(scenes::text, '') as scenes, coalesce(moments::text, '') as moments, coalesce(premiered_on::text, '') as premiered_on
    from public.series`);
  const seen = new Set<string>();
  const problems: string[] = [];
  for (const entry of registry) {
    const key = `${entry.storage}:${entry.storage_key}`;
    seen.add(key);
    const expected = rows.get(key);
    if (!expected) { if (entry.state !== "withdrawn") problems.push(`in the registry, nowhere else: ${entry.title} (${key}, ${entry.state})`); continue; }
    // The team's own decisions (hidden) and a re-recording (withdrawn) are the registry's to make.
    const decided = (entry.state === "hidden" && expected.state === "published") || (entry.state === "withdrawn" && expected.state !== "draft");
    if (entry.state !== expected.state && !decided)
      problems.push(`${entry.title}: registry says ${entry.state}, the site says ${expected.state}`);
    if (expected.state === "published" && entry.state === "published") {
      for (const field of ["title", "author_name", "language", "cover", "cover_focus", "duration_seconds", "scenes", "moments", "premiered_on"] as const) {
        const want = expected[field] == null ? "" : String(expected[field]);
        if (entry[field] !== want) problems.push(`${entry.title}: ${field} is "${entry[field]}" in the registry, "${want}" on the site`);
      }
    }
    if ((entry.bok_id || null) !== expected.bok_id) problems.push(`${entry.title}: bok ${entry.bok_id || "none"} in the registry, ${expected.bok_id ?? "none"} on the site`);
  }
  for (const [key, row] of rows) if (!seen.has(key)) problems.push(`not in the registry: ${row.author_name} — ${row.title} (${row.state})`);
  console.log(problems.length ? problems.join("\n") : `registry agrees with the site: ${registry.length} Series`);
  process.exit(problems.length ? 1 : 0);
}

const q = (value: string | number | null) => value == null ? "null" : typeof value === "number" ? String(value) : `'${value.replace(/'/g, "''")}'`;
const columns = ["bok_id", "format", "storage", "storage_key", "state", "language", "title", "author_name", "author_space_id", "duration_seconds", "scenes", "moments", "premiered_on", "cover", "cover_focus", "note"] as const;
const lines = [...rows.values()].map((row) => `  (${columns.map((column) => {
  const value = row[column];
  if (column === "bok_id" || column === "author_space_id") return value ? `${q(value as string)}::uuid` : "null";
  if (column === "premiered_on") return value ? `${q(value as string)}::date` : "null";
  return q(value as string | number | null);
}).join(", ")})`);
const text = `-- Generated by scripts/series-registry/backfill.mts on ${new Date().toISOString()}.
-- ${rows.size} Series. Names unpublished links: keep out of git.
begin;
insert into public.series (${columns.join(", ")}) values
${lines.join(",\n")}
on conflict (storage, storage_key) do update set
  bok_id = coalesce(excluded.bok_id, public.series.bok_id),
  author_space_id = coalesce(excluded.author_space_id, public.series.author_space_id),
  -- Hidden by the team or withdrawn by a re-recording: not this script's to undo.
  state = case when public.series.state in ('hidden', 'withdrawn') then public.series.state else excluded.state end,
  cover = excluded.cover, cover_focus = excluded.cover_focus,
  language = excluded.language, title = excluded.title, author_name = excluded.author_name,
  duration_seconds = excluded.duration_seconds, scenes = excluded.scenes, moments = excluded.moments,
  premiered_on = excluded.premiered_on, note = excluded.note, updated_at = now();
select state, storage, count(*) from public.series group by 1, 2 order by 1, 2;
commit;
`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, text, { mode: 0o600 });
const count = (state: string) => [...rows.values()].filter((row) => row.state === state).length;
console.log(`${rows.size} Series → ${out}`);
console.log(`published ${count("published")}, link only ${count("link")}, draft ${count("draft")}`);
