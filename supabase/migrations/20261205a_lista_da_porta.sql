-- Lista da porta: permissão 'community.checkin' só para ver a lista e marcar quem chegou
create or replace function app.can_door_community() returns boolean language sql stable security definer set search_path to 'public','app'
as $$ select app.can_manage_community() or app.has_permission('community.checkin') $$;
-- admin_community_giras, admin_community_signups, admin_community_pay e admin_community_checkin
-- passaram a checar app.can_door_community() em vez de app.can_manage_community().
-- Amanda recebeu a permissão em 05/12/2026 (recepção da Festa de Exu).
