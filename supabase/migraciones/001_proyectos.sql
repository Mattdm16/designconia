-- DesignConia — tabla de proyectos por docente (Supabase/Postgres).
--
-- Un solo docente, una sola fila: cada cuenta guarda su agregado V3 completo
-- en `datos` (JSONB). Las políticas RLS garantizan que nadie lea ni escriba
-- proyectos ajenos. Ejecutar una vez en el editor SQL del proyecto Supabase.

create table if not exists public.proyectos (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  datos jsonb not null,
  app_version text not null default 'desconocida',
  actualizado_en timestamptz not null default now()
);

alter table public.proyectos
  drop constraint if exists proyectos_datos_tamano_max;
alter table public.proyectos
  add constraint proyectos_datos_tamano_max
  check (octet_length(datos::text) <= 10485760);

create or replace function public.actualizar_fecha_proyecto()
returns trigger
language plpgsql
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

alter table public.proyectos enable row level security;

drop policy if exists "El docente lee solo su proyecto" on public.proyectos;
create policy "El docente lee solo su proyecto"
  on public.proyectos for select
  to authenticated
  using (auth.uid() = owner_id);

drop policy if exists "El docente crea su proyecto" on public.proyectos;
create policy "El docente crea su proyecto"
  on public.proyectos for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "El docente actualiza su proyecto" on public.proyectos;
create policy "El docente actualiza su proyecto"
  on public.proyectos for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);
