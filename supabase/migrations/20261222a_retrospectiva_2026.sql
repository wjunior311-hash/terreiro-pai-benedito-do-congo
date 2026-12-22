-- Retrospectiva "Seu 2026 na casa": números pessoais de cada filho (desde que o app chegou, out/2026).
-- Abre para todos em 28/12/2026; antes disso só admins conseguem ver (para testar).
create or replace function app.retro_abre() returns timestamptz language sql immutable as $$ select timestamptz '2026-12-28 00:00-03' $$;

create or replace function app.retrospectiva_2026() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'app' as $$
declare
  u uuid := auth.uid(); p public.profiles; v jsonb; ini timestamptz := '2026-01-01 00:00-03'; fim timestamptz := '2027-01-01 00:00-03';
  g_n int; g_media numeric; giras jsonb; turnos int; tarefas int; subtarefas int; itens int;
  reac_dadas int; reac_receb int; posts int; coments int; leu int; total_cont int; emi int; total_emi int;
  ins int; ins_total int; rara jsonb; desejo text; fita int;
  s_giras numeric; s_mao numeric; s_roda numeric; s_saber numeric; jeito text;
begin
  if u is null then raise exception 'Faça login'; end if;
  if now() < app.retro_abre() and not app.is_admin() then return jsonb_build_object('aberta', false); end if;
  select * into p from public.profiles where id = u;

  select count(*), coalesce(jsonb_agg(jsonb_build_object('nome', g.name, 'data', (g.starts_at at time zone 'America/Sao_Paulo')::date) order by g.starts_at), '[]')
    into g_n, giras
    from public.gira_responses r join public.giras g on g.id = r.gira_id
   where r.profile_id = u and r.status = 'going' and g.starts_at >= ini and g.starts_at < fim and g.starts_at <= now();
  select round(avg(c), 1) into g_media from (select count(*) c from public.gira_responses r join public.giras g on g.id = r.gira_id
     where r.status = 'going' and g.starts_at >= ini and g.starts_at <= now() group by r.profile_id) x;

  select count(*) into turnos from public.gira_turn_availability a join public.gira_turns t on t.id = a.gira_turn_id where a.profile_id = u;
  select count(*) into tarefas from public.task_status where completed_by = u and done;
  select count(*) into subtarefas from public.gira_subtask_status where completed_by = u and done;
  select count(*) into itens from public.gira_bring_claims where profile_id = u and active;

  select count(*) into reac_dadas from public.community_post_reactions where profile_id = u;
  select count(*) into reac_receb from public.community_post_reactions r join public.community_posts x on x.id = r.post_id where x.author_id = u and r.profile_id <> u;
  select count(*) into posts from public.community_posts where author_id = u;
  select count(*) into coments from public.community_post_comments where author_id = u;

  select count(*) into leu from public.house_content_reads r join public.house_contents c on c.id = r.content_id where r.profile_id = u and not c.is_draft;
  select count(*) into total_cont from public.house_contents where not is_draft;
  select count(*) into emi from public.newsletter_reads r join public.newsletter_editions e on e.id = r.edition_id where r.profile_id = u and e.status = 'published';
  select count(*) into total_emi from public.newsletter_editions where status = 'published';

  select count(distinct badge) into ins from public.badge_awards where profile_id = u;
  select count(distinct badge) into ins_total from public.badge_awards;
  select jsonb_build_object('badge', x.badge, 'nome', app.badge_label(x.badge), 'quantos', x.q) into rara
    from (select b.badge, (select count(distinct b2.profile_id) from public.badge_awards b2 where b2.badge = b.badge) q
            from public.badge_awards b where b.profile_id = u group by b.badge order by 2, 1 limit 1) x;

  select b.desejo, b.fita into desejo, fita from public.baoba_presentes b where b.profile_id = u;

  -- "jeito de ser casa": em que a pessoa mais se destacou em relação à média da casa
  s_giras := g_n / greatest(coalesce(g_media, 1), 1);
  s_mao := (turnos + tarefas + subtarefas + itens)::numeric / greatest((
              (select count(*) from public.gira_turn_availability) + (select count(*) from public.task_status where done)
            + (select count(*) from public.gira_subtask_status where done) + (select count(*) from public.gira_bring_claims where active)
            )::numeric / greatest((select count(*) from public.profiles where is_active), 1), 1);
  s_roda := (reac_dadas + posts * 5 + coments * 3)::numeric / greatest(((select count(*) from public.community_post_reactions) + (select count(*) from public.community_posts) * 5
            + (select count(*) from public.community_post_comments) * 3)::numeric / greatest((select count(*) from public.profiles where is_active), 1), 1);
  s_saber := (leu + emi)::numeric / greatest(total_cont + total_emi, 1) * 1.6;
  jeito := case greatest(s_giras, s_mao, s_roda, s_saber)
             when s_saber then 'saber' when s_mao then 'mao' when s_roda then 'roda' else 'presenca' end;

  return jsonb_build_object(
    'aberta', true, 'nome', split_part(p.name, ' ', 1), 'nome_completo', p.name, 'orixa', p.orixa_symbol, 'desde', p.na_casa_desde,
    'giras', jsonb_build_object('n', g_n, 'media', g_media, 'lista', giras),
    'mao', jsonb_build_object('turnos', turnos, 'tarefas', tarefas, 'subtarefas', subtarefas, 'itens', itens),
    'roda', jsonb_build_object('dados', reac_dadas, 'recebidos', reac_receb, 'posts', posts, 'comentarios', coments),
    'leitura', jsonb_build_object('conteudos', leu, 'total_conteudos', total_cont, 'emi', emi, 'total_emi', total_emi),
    'insignias', jsonb_build_object('n', ins, 'total', ins_total, 'rara', rara),
    'baoba', case when desejo is not null then jsonb_build_object('desejo', desejo, 'fita', fita) end,
    'jeito', jeito);
end $$;

create or replace function public.retrospectiva_2026() returns jsonb language sql stable set search_path to 'public', 'app' as $$ select app.retrospectiva_2026() $$;
revoke all on function public.retrospectiva_2026() from public, anon;
grant execute on function public.retrospectiva_2026(), app.retrospectiva_2026() to authenticated;
notify pgrst, 'reload schema';
