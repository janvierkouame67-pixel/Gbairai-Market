-- Gbairai Market : mise à jour 24 (29 nov. 2026) — Paiement en ligne des offres (CinetPay)
-- Le vendeur paie Pro, Vedette ou Bannière par Orange Money, MTN, Moov, Wave ou carte.
-- Le serveur (api/paiement.js, clé SUPABASE_SERVICE_ROLE_KEY) vérifie chez CinetPay puis active l'offre tout seul.
-- À lancer une fois dans Supabase › SQL Editor (on peut le relancer sans risque).

alter table public.payments add column if not exists transaction_id text;
create unique index if not exists payments_transaction_id on public.payments(transaction_id) where transaction_id is not null;

alter table public.payments drop constraint if exists payments_operateur_check;
alter table public.payments add constraint payments_operateur_check
  check (operateur in ('orange','mtn','moov','wave','cinetpay'));
alter table public.payments drop constraint if exists payments_statut_check;
alter table public.payments add constraint payments_statut_check
  check (statut in ('attente','valide','refuse','en_ligne','echoue'));

-- Activer une offre (utilisé par l'admin et par le paiement en ligne)
create or replace function public.activer_offre(pid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p payments;
begin
  select * into p from payments where id = pid for update;
  if p.id is null then raise exception 'Paiement introuvable'; end if;
  if p.statut = 'valide' then return; end if;
  update payments set statut = 'valide' where id = pid;
  if p.type = 'pro' then
    update shops set formule = 'pro',
      pro_fin = greatest(coalesce(pro_fin, current_date), current_date) + (p.duree * 30)
    where id = p.shop_id;
  elsif p.type = 'vedette' then
    update shops set vedette = true,
      vedette_fin = greatest(coalesce(vedette_fin, current_date), current_date) + (p.duree * 7)
    where id = p.shop_id;
  end if;
end; $$;
revoke execute on function public.activer_offre(uuid) from public, anon, authenticated;
grant execute on function public.activer_offre(uuid) to service_role;

-- L'admin garde son bouton « Valider et activer » (paiement à la main)
create or replace function public.valider_paiement(pid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare st text;
begin
  if not is_admin() then raise exception 'Réservé à l''administrateur'; end if;
  select statut into st from payments where id = pid;
  if st is null or st not in ('attente','en_ligne') then raise exception 'Paiement introuvable ou déjà traité'; end if;
  perform activer_offre(pid);
end; $$;
grant execute on function public.valider_paiement(uuid) to authenticated;
