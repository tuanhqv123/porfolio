-- Portfolio content schema (D1 / SQLite)

create table if not exists posts (
  id integer primary key autoincrement,
  slug text not null unique,
  category text not null check (category in ('coding', 'libraries', 'infra', 'journal')),
  title text not null,
  excerpt text,
  body text not null,
  date_label text,
  published integer not null default 1,
  pinned integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create index if not exists posts_listing on posts (published, pinned desc, created_at desc);
create index if not exists posts_category on posts (category, created_at desc);

create table if not exists items (
  id integer primary key autoincrement,
  category text not null check (category in ('cert', 'competition', 'project', 'product')),
  title text not null,
  description text,
  meta text,
  date_label text,
  sort_order integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create index if not exists items_category on items (category, sort_order);

create table if not exists subscribers (
  id integer primary key autoincrement,
  email text not null unique,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
