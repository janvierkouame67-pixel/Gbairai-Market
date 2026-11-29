-- Gbairai Market : mise à jour 23 (29 nov. 2026) — Espace client « paradis »
-- La roue du vendredi : un tour par semaine, le vendredi, pour les clients
-- qui ont déjà gagné des Coins par un vrai achat confirmé. Le gain va dans Gbairai Coins.
-- À lancer une fois dans Supabase › SQL Editor (on peut le relancer sans risque).

create or replace function public.roue_tourner()
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  t text := mon_tel();
  semaine text := to_char(now() at time zone 'UTC', 'IYYY-IW');
  r float := random();
  gain int;
  deja int;
begin
  if auth.uid() is null or length(t) < 11 then
    return jsonb_build_object('ok', false, 'raison', 'compte');
  end if;
  -- Abidjan = UTC : vendredi = 5
  if extract(isodow from now() at time zone 'UTC') <> 5 then
    return jsonb_build_object('ok', false, 'raison', 'jour');
  end if;
  if not exists (select 1 from coins_gains where tel = t and raison = 'Achat') then
    return jsonb_build_object('ok', false, 'raison', 'achat');
  end if;
  select coins into deja from coins_gains where ref = 'roue:' || t || ':' || semaine;
  if found then
    return jsonb_build_object('ok', false, 'raison', 'deja', 'gain', deja);
  end if;
  gain := case when r < 0.30 then 10 when r < 0.60 then 20 when r < 0.80 then 30
               when r < 0.93 then 50 when r < 0.99 then 100 else 200 end;
  insert into coins_gains(tel, coins, raison, ref)
    values (t, gain, 'Roue du vendredi', 'roue:' || t || ':' || semaine)
    on conflict (ref) do nothing;
  return jsonb_build_object('ok', true, 'gain', gain);
end; $$;

revoke execute on function public.roue_tourner() from public, anon;
grant execute on function public.roue_tourner() to authenticated;
