-- Gbairai Market : mise à jour 21 « Livraison »
--  - le vendeur fixe ses frais par zone : même commune, autre commune d'Abidjan, autre ville (par car), retrait sur place
--  - le client choisit sa livraison avant de commander ; les frais et le total à payer s'affichent
--  - paiement à la livraison, ou avance demandée (frais seulement, ou tout) pour les envois par car
--  - le livreur peut valider le code secret du client depuis son lien de course → la commande passe « livrée »
-- À coller dans Supabase › SQL Editor, puis « Run ». On peut le relancer sans risque.

-- 1. Boutiques : réglages de livraison
--    { "c": frais même commune, "a": frais autre commune d'Abidjan, "v": frais autre ville (car),
--      "r": retrait sur place (true/false), "g": livraison offerte dès ce montant, "av": '' | 'frais' | 'tout' (avance pour l'autre ville),
--      "qui": 'moi' | 'livreur' | 'les2' }
alter table public.shops add column if not exists livraison_opts jsonb not null default '{}'::jsonb;
alter table public.shops drop constraint if exists shops_livraison_opts;
alter table public.shops add constraint shops_livraison_opts check (jsonb_typeof(livraison_opts) = 'object' and pg_column_size(livraison_opts) <= 2000);

-- 2. Commandes : livraison choisie par le client
alter table public.orders add column if not exists livraison_mode text not null default '';
alter table public.orders add column if not exists frais_livraison int not null default 0;
alter table public.orders add column if not exists paiement text not null default '';
alter table public.orders drop constraint if exists orders_livraison_mode;
alter table public.orders add constraint orders_livraison_mode check (livraison_mode in ('','commune','abidjan','ville','retrait'));
alter table public.orders drop constraint if exists orders_frais_livraison;
alter table public.orders add constraint orders_frais_livraison check (frais_livraison between 0 and 500000);
alter table public.orders drop constraint if exists orders_paiement;
alter table public.orders add constraint orders_paiement check (paiement in ('','livraison','avance_frais','avance'));

-- 3. Le livreur voit la livraison choisie et ce qu'il doit encaisser
drop function if exists public.livreur_course(uuid, uuid);
create or replace function public.livreur_course(oid uuid, cle uuid)
returns table (boutique text, client_nom text, client_tel text, client_adresse text, total int, items jsonb, livraison text,
  livraison_mode text, frais_livraison int, paiement text, a_code boolean, livree_code boolean)
language sql stable security definer set search_path = public as $$
  select s.nom, o.client_nom, o.client_tel, o.client_adresse, o.total, o.items, o.livraison,
         o.livraison_mode, o.frais_livraison, o.paiement,
         exists (select 1 from order_codes k where k.order_id = o.id), o.livree_code
  from orders o join shops s on s.id = o.shop_id where o.id = oid and o.livreur_cle = cle and cle is not null;
$$;
grant execute on function public.livreur_course(uuid, uuid) to anon, authenticated;

-- 4. Le livreur valide le code du client (5 essais au plus, comme pour le vendeur)
create or replace function public.livreur_confirmer(oid uuid, cle uuid, c text) returns text
language plpgsql security definer set search_path = public as $$
declare o orders; k order_codes;
begin
  select * into o from orders where id = oid and livreur_cle = cle and cle is not null;
  if o.id is null then return 'introuvable'; end if;
  if o.statut = 'annulee' then return 'annulee'; end if;
  if o.livree_code then return 'deja'; end if;
  select * into k from order_codes where order_id = oid for update;
  if k.order_id is null then return 'aucun'; end if;
  if k.essais >= 5 then return 'bloque'; end if;
  if k.code <> coalesce(c, '') then update order_codes set essais = essais + 1 where order_id = oid; return 'faux'; end if;
  update orders set livraison = 'livree', livree_code = true, statut = 'confirmee' where id = oid;
  return 'ok';
end; $$;
grant execute on function public.livreur_confirmer(uuid, uuid, text) to anon, authenticated;


-- 5. Reçu : frais de livraison et total à payer
drop function if exists public.recu_public(uuid);
create or replace function public.recu_public(oid uuid)
returns table (boutique text, slug text, whatsapp text, ville text, quartier text, logo text, recu_num int, created_at timestamptz,
  items jsonb, total int, statut text, livraison text, livree_code boolean, paye_mode text, client_nom text, point text,
  livraison_mode text, frais_livraison int)
language sql stable security definer set search_path = public as $$
  select s.nom, s.slug, s.whatsapp, s.ville, s.quartier, s.logo, o.recu_num, o.created_at, o.items, o.total, o.statut,
         o.livraison, o.livree_code, o.paye_mode, o.client_nom, p.nom, o.livraison_mode, o.frais_livraison
  from orders o join shops s on s.id = o.shop_id left join points_vente p on p.id = o.point_id
  where o.id = oid and o.recu_num is not null;
$$;
grant execute on function public.recu_public(uuid) to anon, authenticated;
