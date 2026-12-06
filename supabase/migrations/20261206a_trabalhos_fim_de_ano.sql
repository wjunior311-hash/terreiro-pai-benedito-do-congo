-- Trabalhos de fim de ano: área provisória para os filhos pedirem um período com os Pais
-- (ebó, bori, oferenda...). Uma vaga por período; os Pais chamam no WhatsApp.
create table if not exists public.trabalhos_area (
  id int primary key default 1 check (id = 1),
  aberta boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.trabalhos_area (id, aberta) values (1, false) on conflict do nothing;

create table if not exists public.trabalhos_periodos (
  id uuid primary key default gen_random_uuid(),
  dia date not null,
  periodo text not null check (periodo in ('manha', 'tarde', 'noite')),
  ativo boolean not null default true,
  unique (dia, periodo)
);

create table if not exists public.trabalhos_pedidos (
  id uuid primary key default gen_random_uuid(),
  periodo_id uuid not null references public.trabalhos_periodos(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  tipos text[] not null,
  orientacao text not null,
  detalhe text,
  whatsapp text not null,
  status text not null default 'novo' check (status in ('novo', 'combinado', 'feito', 'cancelado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists trabalhos_pedidos_vaga on public.trabalhos_pedidos (periodo_id) where status <> 'cancelado';
create unique index if not exists trabalhos_pedidos_um_por_pessoa on public.trabalhos_pedidos (profile_id) where status in ('novo', 'combinado');

alter table public.trabalhos_area enable row level security;
alter table public.trabalhos_periodos enable row level security;
alter table public.trabalhos_pedidos enable row level security;

-- períodos de dez/2026
insert into public.trabalhos_periodos (dia, periodo)
select d::date, p from (values ('2026-12-21'), ('2026-12-22'), ('2026-12-28'), ('2026-12-29')) v(d), unnest(array['manha', 'tarde', 'noite']) p
union all select d::date, 'manha' from (values ('2026-12-23'), ('2026-12-30')) v(d)
on conflict do nothing;

-- estado para o filho
create or replace function app.trabalhos_estado() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'app' as $$
declare v_aberta boolean;
begin
  if auth.uid() is null then raise exception 'Faça login'; end if;
  select aberta into v_aberta from public.trabalhos_area where id = 1;
  if not coalesce(v_aberta, false) and not app.is_admin() then return jsonb_build_object('aberta', false); end if;
  return jsonb_build_object(
    'aberta', coalesce(v_aberta, false),
    'telefone', (select phone from public.profiles where id = auth.uid()),
    'periodos', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'dia', t.dia, 'periodo', t.periodo,
        'ocupado', exists (select 1 from public.trabalhos_pedidos x where x.periodo_id = t.id and x.status <> 'cancelado'))
        order by t.dia, array_position(array['manha', 'tarde', 'noite'], t.periodo))
      from public.trabalhos_periodos t where t.ativo and t.dia >= (now() at time zone 'America/Sao_Paulo')::date), '[]'::jsonb),
    'meu', (select jsonb_build_object('id', x.id, 'periodo_id', x.periodo_id, 'dia', t.dia, 'periodo', t.periodo, 'tipos', x.tipos,
        'orientacao', x.orientacao, 'detalhe', x.detalhe, 'whatsapp', x.whatsapp, 'status', x.status)
      from public.trabalhos_pedidos x join public.trabalhos_periodos t on t.id = x.periodo_id
      where x.profile_id = auth.uid() and x.status in ('novo', 'combinado') order by x.created_at desc limit 1));
end $$;

create or replace function app.trabalhos_pedir(p_periodo uuid, p_tipos text[], p_orientacao text, p_detalhe text, p_whatsapp text) returns void
language plpgsql security definer set search_path to 'public', 'app' as $$
declare v_tel text := regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g');
begin
  if auth.uid() is null or not exists (select 1 from public.profiles where id = auth.uid() and is_active) then raise exception 'Faça login'; end if;
  if not coalesce((select aberta from public.trabalhos_area where id = 1), false) then raise exception 'A área de trabalhos está fechada no momento.'; end if;
  if not exists (select 1 from public.trabalhos_periodos where id = p_periodo and ativo and dia >= (now() at time zone 'America/Sao_Paulo')::date) then raise exception 'Esse período não está disponível.'; end if;
  if coalesce(array_length(p_tipos, 1), 0) = 0 then raise exception 'Diga o que você precisa fazer.'; end if;
  if coalesce(trim(p_orientacao), '') = '' then raise exception 'Diga quem orientou.'; end if;
  if length(v_tel) < 10 then raise exception 'Confira o seu WhatsApp.'; end if;
  if exists (select 1 from public.trabalhos_pedidos where profile_id = auth.uid() and status in ('novo', 'combinado')) then
    raise exception 'Você já tem um pedido. Cancele o atual para escolher outro período.'; end if;
  begin
    insert into public.trabalhos_pedidos (periodo_id, profile_id, tipos, orientacao, detalhe, whatsapp)
    values (p_periodo, auth.uid(), p_tipos, trim(p_orientacao), nullif(trim(coalesce(p_detalhe, '')), ''), v_tel);
  exception when unique_violation then
    raise exception 'Esse período acabou de ser escolhido por outra pessoa. Escolha outro.';
  end;
  update public.profiles set phone = v_tel where id = auth.uid() and (phone is null or phone = '');
end $$;

create or replace function app.trabalhos_cancelar() returns void
language plpgsql security definer set search_path to 'public', 'app' as $$
begin
  update public.trabalhos_pedidos set status = 'cancelado', updated_at = now()
   where profile_id = auth.uid() and status = 'novo';
end $$;

-- Pais
create or replace function app.admin_trabalhos() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'app' as $$
begin
  if not app.is_admin() then raise exception 'Acesso negado'; end if;
  return jsonb_build_object(
    'aberta', (select aberta from public.trabalhos_area where id = 1),
    'periodos', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'dia', t.dia, 'periodo', t.periodo,
        'pedido', (select jsonb_build_object('id', x.id, 'nome', p.name, 'tipos', x.tipos, 'orientacao', x.orientacao,
              'detalhe', x.detalhe, 'whatsapp', x.whatsapp, 'status', x.status, 'criado', x.created_at)
            from public.trabalhos_pedidos x join public.profiles p on p.id = x.profile_id
           where x.periodo_id = t.id and x.status <> 'cancelado' limit 1))
        order by t.dia, array_position(array['manha', 'tarde', 'noite'], t.periodo))
      from public.trabalhos_periodos t where t.ativo), '[]'::jsonb));
end $$;

create or replace function app.admin_trabalhos_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path to 'public', 'app' as $$
begin
  if not app.is_admin() then raise exception 'Acesso negado'; end if;
  if p_status not in ('novo', 'combinado', 'feito', 'cancelado') then raise exception 'Situação inválida'; end if;
  update public.trabalhos_pedidos set status = p_status, updated_at = now() where id = p_id;
end $$;

create or replace function app.admin_trabalhos_abrir(p_on boolean) returns void
language plpgsql security definer set search_path to 'public', 'app' as $$
begin
  if not app.is_admin() then raise exception 'Acesso negado'; end if;
  update public.trabalhos_area set aberta = p_on, updated_at = now() where id = 1;
end $$;

create or replace function public.trabalhos_estado() returns jsonb language sql stable set search_path to 'public', 'app' as $$ select app.trabalhos_estado() $$;
create or replace function public.trabalhos_pedir(p_periodo uuid, p_tipos text[], p_orientacao text, p_detalhe text, p_whatsapp text) returns void language sql set search_path to 'public', 'app' as $$ select app.trabalhos_pedir(p_periodo, p_tipos, p_orientacao, p_detalhe, p_whatsapp) $$;
create or replace function public.trabalhos_cancelar() returns void language sql set search_path to 'public', 'app' as $$ select app.trabalhos_cancelar() $$;
create or replace function public.admin_trabalhos() returns jsonb language sql stable set search_path to 'public', 'app' as $$ select app.admin_trabalhos() $$;
create or replace function public.admin_trabalhos_status(p_id uuid, p_status text) returns void language sql set search_path to 'public', 'app' as $$ select app.admin_trabalhos_status(p_id, p_status) $$;
create or replace function public.admin_trabalhos_abrir(p_on boolean) returns void language sql set search_path to 'public', 'app' as $$ select app.admin_trabalhos_abrir(p_on) $$;

revoke all on function public.trabalhos_estado(), public.trabalhos_pedir(uuid, text[], text, text, text), public.trabalhos_cancelar(),
  public.admin_trabalhos(), public.admin_trabalhos_status(uuid, text), public.admin_trabalhos_abrir(boolean) from public, anon;
grant execute on function public.trabalhos_estado(), public.trabalhos_pedir(uuid, text[], text, text, text), public.trabalhos_cancelar(),
  public.admin_trabalhos(), public.admin_trabalhos_status(uuid, text), public.admin_trabalhos_abrir(boolean) to authenticated;
grant execute on function app.trabalhos_estado(), app.trabalhos_pedir(uuid, text[], text, text, text), app.trabalhos_cancelar(),
  app.admin_trabalhos(), app.admin_trabalhos_status(uuid, text), app.admin_trabalhos_abrir(boolean) to authenticated;

-- aberta em 06/12/2026, sem notificação (pedido do Wagner)
update public.trabalhos_area set aberta = true, updated_at = now() where id = 1;
notify pgrst, 'reload schema';
