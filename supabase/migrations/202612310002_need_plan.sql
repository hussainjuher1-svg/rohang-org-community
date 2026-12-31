alter table public.needs add column if not exists steps jsonb not null default '[]';
