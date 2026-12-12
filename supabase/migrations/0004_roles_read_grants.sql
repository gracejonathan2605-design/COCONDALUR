-- 0004 : garantit que l'utilisateur connecté peut lire ses propres rôles (idempotent).
grant usage on schema public to anon, authenticated, service_role;
grant select on public.user_roles to authenticated;
grant select on public.roles to authenticated;
grant all on public.user_roles, public.roles to service_role;

drop policy if exists "own roles read" on public.user_roles;
create policy "own roles read" on public.user_roles for select using (user_id = auth.uid());

drop policy if exists "roles readable by authenticated" on public.roles;
create policy "roles readable by authenticated" on public.roles for select to authenticated using (true);
