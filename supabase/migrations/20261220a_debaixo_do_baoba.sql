-- Debaixo do Baobá (fim de ano 2026): cada filho deixa um presente (cartinha + fita de desejo
-- para 2027 + pano da trouxinha + assinatura com o dedo). Um por pessoa, sempre com nome,
-- sem aprovação. Aberto até 06/01/2027; depois, só leitura. Quem deixa ganha "Semente para 2027".
create table if not exists public.baoba_presentes (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  tipo text not null check (tipo in ('Reflexão', 'Mensagem', 'Aprendizado')),
  texto text not null check (length(texto) between 10 and 600),
  desejo text not null check (length(desejo) between 3 and 90),
  fita int not null default 0 check (fita between 0 and 5),
  pano int not null default 0 check (pano between 0 and 5),
  assinatura text not null check (assinatura like 'data:image/png;base64,%' and length(assinatura) < 400000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.baoba_presentes enable row level security;

create or replace function app.baoba_ate() returns timestamptz language sql immutable as $$ select timestamptz '2027-01-06 23:59:59-03' $$;

-- lista leve (sem texto e assinatura) para a árvore, a lista e o card do Início
create or replace function app.baoba_estado() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'app' as $$
begin
  if auth.uid() is null then raise exception 'Faça login'; end if;
  return jsonb_build_object(
    'aberto', now() <= app.baoba_ate(),
    'ate', app.baoba_ate(),
    'filhos', (select count(*) from public.profiles where is_active),
    'presentes', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'nome', p.name, 'desejo', b.desejo, 'fita', b.fita, 'pano', b.pano,
        'meu', b.profile_id = auth.uid()) order by b.created_at)
      from public.baoba_presentes b join public.profiles p on p.id = b.profile_id), '[]'::jsonb));
end $$;

create or replace function app.baoba_presente(p_id uuid) returns jsonb
language sql stable security definer set search_path to 'public', 'app' as $$
  select jsonb_build_object('id', b.id, 'nome', p.name, 'tipo', b.tipo, 'texto', b.texto, 'desejo', b.desejo, 'fita', b.fita,
         'pano', b.pano, 'assinatura', b.assinatura, 'meu', b.profile_id = auth.uid())
    from public.baoba_presentes b join public.profiles p on p.id = b.profile_id
   where b.id = p_id and auth.uid() is not null
$$;

create or replace function app.baoba_salvar(p_tipo text, p_texto text, p_desejo text, p_fita int, p_pano int, p_assinatura text) returns uuid
language plpgsql security definer set search_path to 'public', 'app' as $$
declare v uuid;
begin
  if auth.uid() is null or not exists (select 1 from public.profiles where id = auth.uid() and is_active) then raise exception 'Faça login'; end if;
  if now() > app.baoba_ate() then raise exception 'O Baobá recebeu presentes até 6 de janeiro.'; end if;
  if length(trim(coalesce(p_texto, ''))) < 10 then raise exception 'Escreva um pouco mais na sua cartinha.'; end if;
  if length(trim(coalesce(p_desejo, ''))) < 3 then raise exception 'Escreva o seu desejo para 2027.'; end if;
  if coalesce(p_assinatura, '') not like 'data:image/png;base64,%' then raise exception 'Assine com o dedo antes de pendurar.'; end if;
  insert into public.baoba_presentes (profile_id, tipo, texto, desejo, fita, pano, assinatura)
  values (auth.uid(), p_tipo, trim(p_texto), trim(p_desejo), coalesce(p_fita, 0), coalesce(p_pano, 0), p_assinatura)
  on conflict (profile_id) do update set tipo = excluded.tipo, texto = excluded.texto, desejo = excluded.desejo, fita = excluded.fita,
    pano = excluded.pano, assinatura = excluded.assinatura, updated_at = now()
  returning id into v;
  insert into public.badge_grants (profile_id, badge, granted_by) values (auth.uid(), 'semente2027', auth.uid()) on conflict do nothing;
  perform app.sync_badges(auth.uid());
  return v;
end $$;

create or replace function public.baoba_estado() returns jsonb language sql stable set search_path to 'public', 'app' as $$ select app.baoba_estado() $$;
create or replace function public.baoba_presente(p_id uuid) returns jsonb language sql stable set search_path to 'public', 'app' as $$ select app.baoba_presente(p_id) $$;
create or replace function public.baoba_salvar(p_tipo text, p_texto text, p_desejo text, p_fita int, p_pano int, p_assinatura text) returns uuid language sql set search_path to 'public', 'app' as $$ select app.baoba_salvar(p_tipo, p_texto, p_desejo, p_fita, p_pano, p_assinatura) $$;
revoke all on function public.baoba_estado(), public.baoba_presente(uuid), public.baoba_salvar(text, text, text, int, int, text) from public, anon;
grant execute on function public.baoba_estado(), public.baoba_presente(uuid), public.baoba_salvar(text, text, text, int, int, text),
  app.baoba_estado(), app.baoba_presente(uuid), app.baoba_salvar(text, text, text, int, int, text), app.baoba_ate() to authenticated;

-- nome da insígnia
do $$ declare d text; begin
  d := pg_get_functiondef('app.badge_label(text)'::regprocedure);
  if position('semente2027' in d) = 0 then
    d := replace(d, $q$when p_badge = 'mutirao'   then 'Mutirão da reforma 🧱'$q$, $q$when p_badge = 'mutirao'   then 'Mutirão da reforma 🧱'
    when p_badge = 'semente2027' then 'Semente para 2027 🌱'$q$);
    execute d;
  end if;
end $$;
notify pgrst, 'reload schema';
