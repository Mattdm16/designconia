-- DesignConia — múltiples proyectos curriculares por usuario en Supabase/Postgres.
--
-- Evoluciona `public.proyectos` de 1 fila por usuario (001) a N proyectos por
-- usuario, conservando cualquier proyecto previo. Idempotente: puede ejecutarse
-- tanto sobre una BD que ya tenía 001 como sobre una BD nueva.

create extension if not exists pgcrypto;

create table if not exists public.proyectos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  nombre text not null default 'Proyecto principal',
  datos jsonb not null,
  total_marcos integer not null default 0,
  total_programas integer not null default 0,
  total_asignaturas integer not null default 0,
  app_version text not null default 'desconocida',
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- Si la tabla provenía de 001 (PK en owner_id), añade `id` UUID como nueva PK.
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'proyectos'
      and column_name = 'id'
  ) then
    alter table public.proyectos add column id uuid default gen_random_uuid();
    update public.proyectos set id = gen_random_uuid() where id is null;
    alter table public.proyectos alter column id set not null;
    alter table public.proyectos drop constraint if exists proyectos_pkey;
    alter table public.proyectos add primary key (id);
  end if;
end $$;

alter table public.proyectos
  add column if not exists nombre text not null default 'Proyecto principal',
  add column if not exists total_marcos integer not null default 0,
  add column if not exists total_programas integer not null default 0,
  add column if not exists total_asignaturas integer not null default 0,
  add column if not exists creado_en timestamptz not null default now();

-- Rellena metadatos ligeros en filas existentes migradas desde 001.
update public.proyectos
set
  nombre = left(
    coalesce(
      nullif(btrim(datos->'proyecto'->>'nombre'), ''),
      'Proyecto principal'
    ),
    120
  ),
  total_marcos = case
    when jsonb_typeof(datos->'proyecto'->'marcos') = 'array'
    then jsonb_array_length(datos->'proyecto'->'marcos')
    else 0
  end,
  total_programas = case
    when jsonb_typeof(datos->'proyecto'->'programas') = 'array'
    then jsonb_array_length(datos->'proyecto'->'programas')
    else 0
  end,
  total_asignaturas = case
    when jsonb_typeof(datos->'proyecto'->'asignaturas') = 'array'
    then jsonb_array_length(datos->'proyecto'->'asignaturas')
    else 0
  end
where total_marcos = 0
  and total_programas = 0
  and total_asignaturas = 0;

alter table public.proyectos
  drop constraint if exists proyectos_datos_tamano_max;
alter table public.proyectos
  add constraint proyectos_datos_tamano_max
  check (octet_length(datos::text) <= 10485760);

alter table public.proyectos
  drop constraint if exists proyectos_nombre_valido;
alter table public.proyectos
  add constraint proyectos_nombre_valido
  check (char_length(btrim(nombre)) between 1 and 120);

create index if not exists idx_proyectos_owner_actualizado
  on public.proyectos (owner_id, actualizado_en desc);

create or replace function public.actualizar_fecha_proyecto()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

drop trigger if exists trg_proyectos_actualizado_en on public.proyectos;
create trigger trg_proyectos_actualizado_en
  before update on public.proyectos
  for each row
  execute function public.actualizar_fecha_proyecto();

-- Principio de mínimo privilegio: bloquea acceso anónimo y limita a usuarios autenticados.
revoke all on table public.proyectos from public, anon;
grant select, insert, update, delete on table public.proyectos to authenticated;

alter table public.proyectos enable row level security;
alter table public.proyectos force row level security;

drop policy if exists "El docente lee solo su proyecto" on public.proyectos;
drop policy if exists "El usuario lee solo sus proyectos" on public.proyectos;
create policy "El usuario lee solo sus proyectos"
  on public.proyectos for select
  to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists "El docente crea su proyecto" on public.proyectos;
drop policy if exists "El usuario crea sus proyectos" on public.proyectos;
create policy "El usuario crea sus proyectos"
  on public.proyectos for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists "El docente actualiza su proyecto" on public.proyectos;
drop policy if exists "El usuario actualiza solo sus proyectos" on public.proyectos;
create policy "El usuario actualiza solo sus proyectos"
  on public.proyectos for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "El docente elimina solo su proyecto" on public.proyectos;
drop policy if exists "El usuario elimina solo sus proyectos" on public.proyectos;
create policy "El usuario elimina solo sus proyectos"
  on public.proyectos for delete
  to authenticated
  using ((select auth.uid()) = owner_id);
