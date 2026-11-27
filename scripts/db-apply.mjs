import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";

const connectionString = process.env.DATABASE_URL_UNPOOLED;

if (!connectionString) {
  console.error("DATABASE_URL_UNPOOLED is missing. Run neon env pull first.");
  process.exit(1);
}

const client = new pg.Client({ connectionString });
await client.connect();

await client.query(`
  create table if not exists public.schema_migrations (
    filename text primary key,
    applied_at timestamptz not null default now()
  )
`);
await client.query(
  "alter table public.schema_migrations enable row level security",
);

const profiles = await client.query(
  "select to_regclass('public.profiles') as profiles",
);
const recorded = await client.query(
  "select filename from public.schema_migrations",
);
const applied = new Set(recorded.rows.map((row) => row.filename));

if (profiles.rows[0].profiles && !applied.has("0001_init.sql")) {
  await client.query(
    "insert into public.schema_migrations (filename) values ('0001_init.sql') on conflict do nothing",
  );
  applied.add("0001_init.sql");
  console.log("Recorded existing db/migrations/0001_init.sql");
}

const files = readdirSync("db/migrations")
  .filter((name) => name.endsWith(".sql"))
  .sort();

for (const filename of files) {
  if (applied.has(filename)) {
    console.log(`Already applied ${filename}`);
    continue;
  }

  const sql = readFileSync(`db/migrations/${filename}`, "utf8");
  await client.query("begin");
  try {
    await client.query(sql);
    await client.query(
      "insert into public.schema_migrations (filename) values ($1)",
      [filename],
    );
    await client.query("commit");
    console.log(`Applied ${filename}`);
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}

const seeded = await client.query(
  "select count(*)::int as n from public.listings",
);
if (seeded.rows[0].n === 0) {
  await client.query(readFileSync("db/seed.sql", "utf8"));
  console.log("Applied db/seed.sql");
} else {
  console.log("Listings already present. Skipped seed.");
}

const live = await client.query(
  "select count(*)::int as n from public.listings where status = 'live'",
);
const money = await client.query(
  "select data_type from information_schema.columns where table_schema = 'public' and table_name = 'listings' and column_name = 'price_paise'",
);
const rls = await client.query(
  `select c.relname
   from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
   order by 1`,
);

console.log(
  JSON.stringify({
    liveListings: live.rows[0].n,
    pricePaiseType: money.rows[0].data_type,
    rlsTables: rls.rows.map((row) => row.relname),
  }),
);

await client.end();
