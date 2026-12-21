-- Acordos financeiros: isenção, valor especial, parcelamento de atrasados e adiamento.
-- Qualquer pessoa do financeiro cria; se quem cria não é Pai/Mãe de santo, fica pendente até um deles aprovar.
-- O motivo só é lido pelo Pai e pela Mãe de santo. O filho vê o combinado, nunca o motivo.
alter table public.monthly_dues add column if not exists agreement_id uuid, add column if not exists amount numeric, add column if not exists due_date date;
alter table public.extra_charges add column if not exists agreement_id uuid;

create table if not exists public.finance_agreements (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  tipo text not null check (tipo in ('isencao', 'valor', 'parcelamento', 'adiamento')),
  mes_de date, mes_ate date,
  valor numeric check (valor is null or valor >= 0),
  meses_atrasados date[],
  parcelas int check (parcelas is null or parcelas between 1 and 12),
  primeira_parcela date,
  novo_vencimento date,
  rever_em date,
  motivo text,
  status text not null default 'pendente' check (status in ('pendente', 'ativo', 'recusado', 'encerrado')),
  ajuste text,
  created_by uuid references public.profiles(id) on delete set null,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.finance_agreement_log (
  id bigserial primary key,
  agreement_id uuid not null references public.finance_agreements(id) on delete cascade,
  actor uuid references public.profiles(id) on delete set null,
  acao text not null,
  at timestamptz not null default now()
);
alter table public.finance_agreements enable row level security;
alter table public.finance_agreement_log enable row level security;

create or replace function app.eh_pai_de_santo() returns boolean language sql stable security definer set search_path to 'public', 'app' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_active and is_pai_de_santo) $$;
create or replace function app.pode_acordos() returns boolean language sql stable security definer set search_path to 'public', 'app' as $$
  select app.is_admin() or app.is_finance_manager() or app.eh_pai_de_santo()
      or app.has_permission('finance.view') or app.has_permission('finance.edit_payer') $$;

-- aplica / desfaz os efeitos nas mensalidades e cobranças
create or replace function app.acordo_aplicar(p_id uuid) returns void
language plpgsql security definer set search_path to 'public', 'app' as $$
declare a public.finance_agreements; m date; v_total numeric; i int; v_mens numeric;
begin
  select * into a from public.finance_agreements where id = p_id;
  if a.status <> 'ativo' then return; end if;
  select monthly_amount into v_mens from public.finance_settings where id = 1;
  if a.tipo in ('isencao', 'valor', 'adiamento') then
    for m in select generate_series(date_trunc('month', a.mes_de), date_trunc('month', a.mes_ate), interval '1 month')::date loop
      insert into public.monthly_dues (profile_id, reference_month, status, agreement_id, amount, due_date, updated_by)
      values (a.profile_id, m, (case when a.tipo = 'isencao' then 'not_applicable' else 'unpaid' end)::charge_status, a.id,
              case when a.tipo = 'valor' then a.valor end, case when a.tipo = 'adiamento' then a.novo_vencimento end, auth.uid())
      on conflict (profile_id, reference_month) do update
        set status = case when monthly_dues.status = 'paid' then monthly_dues.status when a.tipo = 'isencao' then 'not_applicable'::charge_status else 'unpaid'::charge_status end,
            agreement_id = case when monthly_dues.status = 'paid' then monthly_dues.agreement_id else a.id end,
            amount = case when monthly_dues.status = 'paid' then monthly_dues.amount when a.tipo = 'valor' then a.valor else null end,
            due_date = case when monthly_dues.status = 'paid' then monthly_dues.due_date when a.tipo = 'adiamento' then a.novo_vencimento else null end,
            updated_by = auth.uid(), updated_at = now();
    end loop;
  elsif a.tipo = 'parcelamento' then
    select coalesce(sum(coalesce(d.amount, v_mens)), 0) into v_total from public.monthly_dues d
     where d.profile_id = a.profile_id and d.reference_month = any (a.meses_atrasados) and d.status = 'unpaid';
    update public.monthly_dues set status = 'not_applicable', agreement_id = a.id, updated_by = auth.uid(), updated_at = now()
     where profile_id = a.profile_id and reference_month = any (a.meses_atrasados) and status = 'unpaid';
    if v_total > 0 then
      for i in 1..a.parcelas loop
        insert into public.extra_charges (profile_id, description, amount, due_date, status, agreement_id, created_by)
        values (a.profile_id, 'Acordo: parcela ' || i || ' de ' || a.parcelas, round(v_total / a.parcelas, 2),
                (a.primeira_parcela + ((i - 1) || ' month')::interval)::date, 'unpaid', a.id, auth.uid());
      end loop;
    end if;
  end if;
end $$;

-- desfaz o que ainda não foi pago (meses e parcelas em aberto)
create or replace function app.acordo_desfazer(p_id uuid, p_so_futuro boolean default false) returns void
language plpgsql security definer set search_path to 'public', 'app' as $$
declare a public.finance_agreements; v_mes date := date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date;
begin
  select * into a from public.finance_agreements where id = p_id;
  if a.tipo = 'parcelamento' then
    if p_so_futuro then return; end if;
    delete from public.extra_charges where agreement_id = a.id and status <> 'paid';
    update public.monthly_dues set status = 'unpaid', agreement_id = null, updated_by = auth.uid(), updated_at = now()
     where agreement_id = a.id and status = 'not_applicable';
  else
    update public.monthly_dues set status = case when status = 'not_applicable' then 'unpaid'::charge_status else status end,
           agreement_id = null, amount = case when status = 'paid' then amount end, due_date = null, updated_by = auth.uid(), updated_at = now()
     where agreement_id = a.id and status <> 'paid' and (not p_so_futuro or reference_month > v_mes);
    -- meses futuros de isenção somem: voltam a ser criados normalmente quando chegar o mês
    delete from public.monthly_dues where profile_id = a.profile_id and reference_month > v_mes and agreement_id is null
       and status = 'unpaid' and reference_month between a.mes_de and a.mes_ate;
  end if;
end $$;

create or replace function app.acordo_log(p_id uuid, p_acao text) returns void language sql security definer set search_path to 'public', 'app' as $$
  insert into public.finance_agreement_log (agreement_id, actor, acao) values (p_id, auth.uid(), p_acao) $$;

create or replace function app.acordo_avisar_pais(p_id uuid) returns void
language plpgsql security definer set search_path to 'public', 'app' as $$
declare r record; v_nome text;
begin
  select p.name into v_nome from public.finance_agreements a join public.profiles p on p.id = a.profile_id where a.id = p_id;
  for r in select id from public.profiles where is_active and is_pai_de_santo and id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000') loop
    perform app.push_enqueue(r.id, 'Acordo para aprovar 🤝', 'Tem um acordo financeiro de ' || split_part(v_nome, ' ', 1) || ' esperando a aprovação de vocês.', '?tela=admin&gestao=acordos', 'acordo:' || p_id);
  end loop;
end $$;

create or replace function app.admin_acordos() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'app' as $$
declare v_pais boolean := app.eh_pai_de_santo();
begin
  if not app.pode_acordos() then raise exception 'Acesso negado'; end if;
  return jsonb_build_object(
    'sou_pai', v_pais,
    'mensalidade', (select monthly_amount from public.finance_settings where id = 1),
    'acordos', coalesce((select jsonb_agg(jsonb_build_object(
        'id', a.id, 'profile_id', a.profile_id, 'nome', p.name, 'tipo', a.tipo, 'mes_de', a.mes_de, 'mes_ate', a.mes_ate, 'valor', a.valor,
        'meses_atrasados', a.meses_atrasados, 'parcelas', a.parcelas, 'primeira_parcela', a.primeira_parcela, 'novo_vencimento', a.novo_vencimento,
        'rever_em', a.rever_em, 'status', a.status, 'ajuste', a.ajuste,
        'motivo', case when v_pais then a.motivo end,
        'criou', (select name from public.profiles where id = a.created_by), 'aprovou', (select name from public.profiles where id = a.approved_by),
        'created_at', a.created_at) order by a.created_at desc)
      from public.finance_agreements a join public.profiles p on p.id = a.profile_id), '[]'::jsonb),
    'atrasados', coalesce((select jsonb_object_agg(x.profile_id, x.meses) from (select profile_id, jsonb_agg(reference_month order by reference_month) meses
        from public.monthly_dues where status = 'unpaid' and reference_month <= date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date
        group by profile_id) x), '{}'::jsonb));
end $$;

create or replace function app.admin_acordo_salvar(p_id uuid, p_profile uuid, p_tipo text, p_mes_de date, p_mes_ate date, p_valor numeric,
  p_meses date[], p_parcelas int, p_primeira date, p_vencimento date, p_rever date, p_motivo text) returns uuid
language plpgsql security definer set search_path to 'public', 'app' as $$
declare v uuid := p_id; v_pais boolean := app.eh_pai_de_santo(); v_status text; v_antigo public.finance_agreements;
begin
  if not app.pode_acordos() then raise exception 'Acesso negado'; end if;
  if p_tipo not in ('isencao', 'valor', 'parcelamento', 'adiamento') then raise exception 'Tipo inválido'; end if;
  if p_tipo in ('isencao', 'valor', 'adiamento') and (p_mes_de is null or p_mes_ate is null or p_mes_ate < p_mes_de) then raise exception 'Confira o período.'; end if;
  if p_tipo = 'valor' and (p_valor is null or p_valor < 0) then raise exception 'Escreva o valor combinado.'; end if;
  if p_tipo = 'adiamento' and p_vencimento is null then raise exception 'Escolha a nova data de vencimento.'; end if;
  if p_tipo = 'parcelamento' and (coalesce(array_length(p_meses, 1), 0) = 0 or p_parcelas is null or p_primeira is null) then raise exception 'Escolha os meses, as parcelas e a 1ª data.'; end if;
  v_status := case when v_pais then 'ativo' else 'pendente' end;
  if v is not null then
    select * into v_antigo from public.finance_agreements where id = v;
    if not found then raise exception 'Acordo não encontrado.'; end if;
    if v_antigo.status = 'ativo' then perform app.acordo_desfazer(v); end if;
    update public.finance_agreements set profile_id = p_profile, tipo = p_tipo, mes_de = date_trunc('month', p_mes_de), mes_ate = date_trunc('month', p_mes_ate),
      valor = p_valor, meses_atrasados = p_meses, parcelas = p_parcelas, primeira_parcela = p_primeira, novo_vencimento = p_vencimento, rever_em = p_rever,
      motivo = case when v_pais or coalesce(trim(p_motivo), '') <> '' then nullif(trim(coalesce(p_motivo, '')), '') else motivo end,
      status = v_status, ajuste = null, approved_by = case when v_pais then auth.uid() end, approved_at = case when v_pais then now() end, updated_at = now()
     where id = v;
    perform app.acordo_log(v, 'editou');
  else
    insert into public.finance_agreements (profile_id, tipo, mes_de, mes_ate, valor, meses_atrasados, parcelas, primeira_parcela, novo_vencimento, rever_em, motivo, status, created_by, approved_by, approved_at)
    values (p_profile, p_tipo, date_trunc('month', p_mes_de), date_trunc('month', p_mes_ate), p_valor, p_meses, p_parcelas, p_primeira, p_vencimento, p_rever,
            nullif(trim(coalesce(p_motivo, '')), ''), v_status, auth.uid(), case when v_pais then auth.uid() end, case when v_pais then now() end)
    returning id into v;
    perform app.acordo_log(v, 'criou');
  end if;
  if v_status = 'ativo' then perform app.acordo_aplicar(v); perform app.acordo_log(v, 'aprovou'); perform app.acordo_avisar_filho(v);
  else perform app.acordo_avisar_pais(v); end if;
  return v;
end $$;

create or replace function app.acordo_avisar_filho(p_id uuid) returns void
language plpgsql security definer set search_path to 'public', 'app' as $$
declare a public.finance_agreements;
begin
  select * into a from public.finance_agreements where id = p_id;
  perform app.push_enqueue(a.profile_id, 'Seu acordo com a casa está valendo 🤍',
    'Combinado com os Pais. Toque para ver como ficaram suas mensalidades.', '?tela=me&financeiro=1', 'acordo-ok:' || p_id);
end $$;

-- aprovar / pedir ajuste / recusar (só Pai e Mãe de santo); encerrar (financeiro)
create or replace function app.admin_acordo_decidir(p_id uuid, p_acao text, p_texto text) returns void
language plpgsql security definer set search_path to 'public', 'app' as $$
declare a public.finance_agreements;
begin
  select * into a from public.finance_agreements where id = p_id;
  if not found then raise exception 'Acordo não encontrado.'; end if;
  if p_acao in ('aprovar', 'ajuste', 'recusar') then
    if not app.eh_pai_de_santo() then raise exception 'Só o Pai e a Mãe de santo aprovam acordos.'; end if;
    if a.status <> 'pendente' then raise exception 'Esse acordo não está aguardando aprovação.'; end if;
  elsif p_acao = 'encerrar' then
    if not app.pode_acordos() then raise exception 'Acesso negado'; end if;
    if a.status <> 'ativo' then raise exception 'Esse acordo não está ativo.'; end if;
  else raise exception 'Ação inválida'; end if;
  if p_acao = 'aprovar' then
    update public.finance_agreements set status = 'ativo', approved_by = auth.uid(), approved_at = now(), ajuste = null, updated_at = now() where id = p_id;
    perform app.acordo_aplicar(p_id); perform app.acordo_log(p_id, 'aprovou'); perform app.acordo_avisar_filho(p_id);
    if a.created_by is not null then perform app.push_enqueue(a.created_by, 'Acordo aprovado ✓', 'Os Pais aprovaram o acordo que você registrou.', '?tela=admin&gestao=acordos', 'acordo-ap:' || p_id); end if;
  elsif p_acao = 'ajuste' then
    update public.finance_agreements set ajuste = nullif(trim(coalesce(p_texto, '')), ''), updated_at = now() where id = p_id;
    perform app.acordo_log(p_id, 'pediu ajuste');
    if a.created_by is not null then perform app.push_enqueue(a.created_by, 'Os Pais pediram um ajuste no acordo', coalesce(nullif(trim(p_texto), ''), 'Abra o acordo para ver.'), '?tela=admin&gestao=acordos', 'acordo-aj:' || p_id); end if;
  elsif p_acao = 'recusar' then
    update public.finance_agreements set status = 'recusado', ajuste = nullif(trim(coalesce(p_texto, '')), ''), updated_at = now() where id = p_id;
    perform app.acordo_log(p_id, 'recusou');
    if a.created_by is not null then perform app.push_enqueue(a.created_by, 'Acordo não aprovado', 'Os Pais não aprovaram o acordo que você registrou.', '?tela=admin&gestao=acordos', 'acordo-rc:' || p_id); end if;
  else
    perform app.acordo_desfazer(p_id, true);
    update public.finance_agreements set status = 'encerrado', mes_ate = least(coalesce(mes_ate, date_trunc('month', now())), date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date), updated_at = now() where id = p_id;
    perform app.acordo_log(p_id, 'encerrou');
  end if;
end $$;

-- o que o filho vê (sem motivo)
create or replace function app.meus_acordos() returns jsonb
language sql stable security definer set search_path to 'public', 'app' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'tipo', a.tipo, 'mes_de', a.mes_de, 'mes_ate', a.mes_ate, 'valor', a.valor,
         'parcelas', a.parcelas, 'primeira_parcela', a.primeira_parcela, 'novo_vencimento', a.novo_vencimento, 'meses_atrasados', a.meses_atrasados) order by a.created_at desc), '[]'::jsonb)
    from public.finance_agreements a
   where a.profile_id = auth.uid() and a.status = 'ativo'
     and (a.tipo = 'parcelamento' and exists (select 1 from public.extra_charges c where c.agreement_id = a.id and c.status <> 'paid')
          or a.tipo <> 'parcelamento' and coalesce(a.novo_vencimento, a.mes_ate + interval '1 month' - interval '1 day') >= (now() at time zone 'America/Sao_Paulo')::date)
$$;

-- lembretes diários: fim do acordo (filho, 7 dias antes do mês seguinte) e "rever em" (financeiro + Pais)
create or replace function app.acordos_lembretes() returns void
language plpgsql security definer set search_path to 'public', 'app' as $$
declare a record; r record; v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  for a in select f.*, p.name from public.finance_agreements f join public.profiles p on p.id = f.profile_id
            where f.status = 'ativo' and f.tipo in ('isencao', 'valor') and (f.mes_ate + interval '1 month')::date - 7 = v_hoje loop
    perform app.push_enqueue(a.profile_id, 'Seu acordo com a casa termina este mês',
      'A partir de ' || to_char(a.mes_ate + interval '1 month', 'MM/YYYY') || ' a mensalidade volta ao valor normal. Qualquer coisa, fale com os Pais. 🤍', '?tela=me&financeiro=1', 'acordo-fim:' || a.id);
  end loop;
  for a in select f.*, p.name from public.finance_agreements f join public.profiles p on p.id = f.profile_id where f.status = 'ativo' and f.rever_em = v_hoje loop
    for r in select id from public.profiles where is_active and (is_pai_de_santo or is_finance_manager or role = 'admin'::app_role) loop
      perform app.push_enqueue(r.id, 'Hoje é dia de rever um acordo 🤝', 'O acordo de ' || split_part(a.name, ' ', 1) || ' tinha revisão marcada para hoje.', '?tela=admin&gestao=acordos', 'acordo-rev:' || a.id);
    end loop;
  end loop;
end $$;

create or replace function public.admin_acordos() returns jsonb language sql stable set search_path to 'public', 'app' as $$ select app.admin_acordos() $$;
create or replace function public.admin_acordo_salvar(p_id uuid, p_profile uuid, p_tipo text, p_mes_de date, p_mes_ate date, p_valor numeric, p_meses date[], p_parcelas int, p_primeira date, p_vencimento date, p_rever date, p_motivo text) returns uuid
  language sql set search_path to 'public', 'app' as $$ select app.admin_acordo_salvar(p_id, p_profile, p_tipo, p_mes_de, p_mes_ate, p_valor, p_meses, p_parcelas, p_primeira, p_vencimento, p_rever, p_motivo) $$;
create or replace function public.admin_acordo_decidir(p_id uuid, p_acao text, p_texto text) returns void language sql set search_path to 'public', 'app' as $$ select app.admin_acordo_decidir(p_id, p_acao, p_texto) $$;
create or replace function public.meus_acordos() returns jsonb language sql stable set search_path to 'public', 'app' as $$ select app.meus_acordos() $$;
revoke all on function public.admin_acordos(), public.admin_acordo_salvar(uuid, uuid, text, date, date, numeric, date[], int, date, date, date, text), public.admin_acordo_decidir(uuid, text, text), public.meus_acordos() from public, anon;
grant execute on function public.admin_acordos(), public.admin_acordo_salvar(uuid, uuid, text, date, date, numeric, date[], int, date, date, date, text), public.admin_acordo_decidir(uuid, text, text), public.meus_acordos(),
  app.admin_acordos(), app.admin_acordo_salvar(uuid, uuid, text, date, date, numeric, date[], int, date, date, date, text), app.admin_acordo_decidir(uuid, text, text), app.meus_acordos(),
  app.eh_pai_de_santo(), app.pode_acordos() to authenticated;
select cron.schedule('acordos-lembretes', '0 12 * * *', $$select app.acordos_lembretes()$$);
notify pgrst, 'reload schema';
