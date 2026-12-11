alter table public.snippets
  add column if not exists language text not null default 'plaintext';
