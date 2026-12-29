-- Einmal komplett im Supabase "SQL Editor" ausführen.
create table public.admins (user_id uuid primary key references auth.users on delete cascade);
alter table public.admins enable row level security;  -- keine Regeln = für Nutzer unsichtbar

create function public.is_admin() returns boolean language sql security definer stable set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  user_email text not null,
  name text not null check (char_length(name) between 1 and 80),
  medium text not null check (medium in ('text','video','photo','graphic','music')),
  mode text not null check (mode in ('live','retro','editor') and not (medium = 'text' and mode = 'retro') and not (mode = 'editor' and medium <> 'text') and not (medium = 'photo' and mode = 'live')),
  status text not null default 'started' check (status in ('started','processing','certified','rejected')),
  manifest jsonb not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.projects enable row level security;
revoke all on public.projects from anon, authenticated;
grant select, delete on public.projects to authenticated;
grant insert (user_id, user_email, name, medium, mode, manifest) on public.projects to authenticated;
grant update (status, manifest) on public.projects to authenticated;

create policy "lesen" on public.projects for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "anlegen" on public.projects for insert to authenticated
  with check (user_id = auth.uid() and user_email = auth.jwt()->>'email');
-- Nutzer: nur solange "angefangen", und niemals selbst zertifizieren
create policy "bearbeiten" on public.projects for update to authenticated
  using (user_id = auth.uid() and status = 'started')
  with check (user_id = auth.uid() and status in ('started','processing'));
create policy "pruefen" on public.projects for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "loeschen" on public.projects for delete to authenticated using (user_id = auth.uid() or public.is_admin());

-- Fingerabdrücke: Uhrzeit kommt vom Server, nachträglich nicht änderbar
create table public.shot_hashes (
  id bigint generated always as identity primary key,
  project_id uuid not null references public.projects on delete cascade,
  seq int not null, hash text not null check (char_length(hash) = 64),
  created_at timestamptz not null default now()
);
alter table public.shot_hashes enable row level security;
revoke all on public.shot_hashes from anon, authenticated;
grant select on public.shot_hashes to authenticated;
grant insert (project_id, seq, hash) on public.shot_hashes to authenticated;
create policy "lesen" on public.shot_hashes for select to authenticated
  using (public.is_admin() or exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));
create policy "anlegen" on public.shot_hashes for insert to authenticated
  with check (exists (select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid() and p.status = 'started'));

-- Privater Dateispeicher, 50 MB pro Datei
insert into storage.buckets (id, name, public, file_size_limit) values ('evidence','evidence',false,52428800);

create function public.may_write(path text) returns boolean language sql stable set search_path = ''
as $$ select (storage.foldername(path))[1] = auth.uid()::text and exists (
  select 1 from public.projects p where p.id::text = (storage.foldername(path))[2]
  and p.user_id = auth.uid() and p.status = 'started') $$;

create policy "evidence hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'evidence' and public.may_write(name));
create policy "evidence ersetzen" on storage.objects for update to authenticated
  using (bucket_id = 'evidence' and public.may_write(name)) with check (bucket_id = 'evidence' and public.may_write(name));
create policy "evidence lesen" on storage.objects for select to authenticated
  using (bucket_id = 'evidence' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "evidence loeschen" on storage.objects for delete to authenticated
  using (bucket_id = 'evidence' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

create function public.delete_own_account() returns void language sql security definer set search_path = ''
as $$ delete from auth.users where id = auth.uid() $$;
revoke execute on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

-- NACH deiner Registrierung dich selbst zum Prüfer machen (E-Mail anpassen):
-- insert into public.admins select id from auth.users where email = 'du@example.com';
