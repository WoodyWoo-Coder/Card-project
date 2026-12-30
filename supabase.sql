-- 在 Supabase 的 SQL Editor 貼上整段,按 Run(只需要做一次)
create table if not exists public.big2_saves (
  code text primary key check (length(code) = 8),
  data jsonb not null check (pg_column_size(data) < 50000),
  updated_at timestamptz not null default now()
);
-- 開啟 RLS 且不給任何 policy:網頁不能直接讀這張表,只能透過下面兩個函式
alter table public.big2_saves enable row level security;

create or replace function public.big2_save(p_code text, p_data jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.big2_saves (code, data) values (p_code, p_data)
  on conflict (code) do update set data = excluded.data, updated_at = now();
$$;

create or replace function public.big2_load(p_code text)
returns jsonb language sql security definer set search_path = '' as $$
  select data from public.big2_saves where code = p_code;
$$;

grant execute on function public.big2_save(text, jsonb) to anon;
grant execute on function public.big2_load(text) to anon;
