-- Gbairai Market : mise à jour 22 « On est heureux »
--  - réactions en nouchi sous chaque article (C'est doux, Ça brille, Y'a pas drap, Je valide, Akwaba)
--  - mot de remerciement du vendeur, montré au client juste après sa commande
-- À coller dans Supabase › SQL Editor, puis « Run ». On peut le relancer sans risque.

-- 1. Compteurs de réactions : une ligne par article et par réaction
create table if not exists public.reactions (
  product_id uuid not null references public.products(id) on delete cascade,
  kind text not null check (kind in ('doux','brille','drap','valide','akwaba')),
  n int not null default 0 check (n >= 0),
  primary key (product_id, kind)
);
alter table public.reactions enable row level security;
drop policy if exists reactions_lire on public.reactions;
create policy reactions_lire on public.reactions for select using (true);
-- tout le monde lit ; personne n'écrit directement : seulement par la fonction reagir()
revoke insert, update, delete on public.reactions from anon, authenticated;
grant select on public.reactions to anon, authenticated;

create or replace function public.reagir(pid uuid, k text, d int)
returns int language plpgsql security definer set search_path = public as $$
declare v int;
begin
  if k not in ('doux','brille','drap','valide','akwaba') or d not in (1, -1) then
    raise exception 'Réaction inconnue';
  end if;
  if not exists (select 1 from public.products where id = pid and visible) then
    raise exception 'Article introuvable';
  end if;
  insert into public.reactions (product_id, kind, n) values (pid, k, greatest(d, 0))
  on conflict (product_id, kind) do update set n = greatest(0, public.reactions.n + d)
  returning n into v;
  return v;
end $$;
revoke all on function public.reagir(uuid, text, int) from public;
grant execute on function public.reagir(uuid, text, int) to anon, authenticated;

-- 2. Mot de remerciement du vendeur (200 caractères au plus)
alter table public.shops add column if not exists merci text not null default '';
alter table public.shops drop constraint if exists shops_merci_len;
alter table public.shops add constraint shops_merci_len check (char_length(merci) <= 200);
