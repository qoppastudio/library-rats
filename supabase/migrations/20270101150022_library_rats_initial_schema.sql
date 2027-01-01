-- ========== profiles ==========
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '' CHECK (char_length(name) <= 80),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (name, avatar_url, updated_at) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ========== groups ==========
CREATE TABLE public.groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  format text NOT NULL CHECK (format IN ('shared', 'free')),
  unit text NOT NULL CHECK (unit IN ('pages', 'minutes')),
  pace_visible boolean NOT NULL DEFAULT true,
  comments_visible boolean NOT NULL DEFAULT true,
  invite_code text NOT NULL UNIQUE DEFAULT upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX groups_created_by_idx ON public.groups (created_by);
GRANT SELECT, DELETE ON public.groups TO authenticated;
GRANT UPDATE (name, description, pace_visible, comments_visible) ON public.groups TO authenticated;
GRANT ALL ON public.groups TO service_role;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

-- ========== group_members ==========
CREATE TABLE public.group_members (
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX group_members_user_group_idx ON public.group_members (user_id, group_id);
GRANT SELECT, DELETE ON public.group_members TO authenticated;
GRANT ALL ON public.group_members TO service_role;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

-- ========== membership helpers ==========
CREATE FUNCTION public.user_group_ids() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT group_id FROM public.group_members WHERE user_id = auth.uid()
$$;
CREATE FUNCTION public.user_admin_group_ids() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT group_id FROM public.group_members WHERE user_id = auth.uid() AND role = 'admin'
$$;
REVOKE EXECUTE ON FUNCTION public.user_group_ids() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.user_admin_group_ids() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.user_group_ids() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.user_admin_group_ids() TO authenticated, service_role;

-- ========== policies: profiles, groups, group_members ==========
CREATE POLICY "Members read own and fellow members' profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR id IN (SELECT gm.user_id FROM public.group_members gm WHERE gm.group_id IN (SELECT public.user_group_ids()))
  );
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid())) WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY "Members read their groups" ON public.groups
  FOR SELECT TO authenticated USING (id IN (SELECT public.user_group_ids()));
CREATE POLICY "Admins update their groups" ON public.groups
  FOR UPDATE TO authenticated
  USING (id IN (SELECT public.user_admin_group_ids()))
  WITH CHECK (id IN (SELECT public.user_admin_group_ids()));
CREATE POLICY "Admins delete their groups" ON public.groups
  FOR DELETE TO authenticated USING (id IN (SELECT public.user_admin_group_ids()));

CREATE POLICY "Members read memberships of their groups" ON public.group_members
  FOR SELECT TO authenticated USING (group_id IN (SELECT public.user_group_ids()));
CREATE POLICY "Members leave, admins remove members" ON public.group_members
  FOR DELETE TO authenticated
  USING (
    role <> 'admin'
    AND (user_id = (SELECT auth.uid()) OR group_id IN (SELECT public.user_admin_group_ids()))
  );

-- ========== signup trigger ==========
CREATE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, name)
  VALUES (NEW.id, left(coalesce(NEW.raw_user_meta_data ->> 'name', ''), 80))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ========== create / join group ==========
CREATE FUNCTION public.create_group(
  _name text, _description text, _format text, _unit text,
  _pace_visible boolean, _comments_visible boolean
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _id uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para criar um clube.'; END IF;
  INSERT INTO public.groups (name, description, format, unit, pace_visible, comments_visible, created_by)
  VALUES (btrim(_name), coalesce(_description, ''), _format, _unit,
          coalesce(_pace_visible, true), coalesce(_comments_visible, true), _uid)
  RETURNING id INTO _id;
  INSERT INTO public.group_members (group_id, user_id, role) VALUES (_id, _uid, 'admin');
  RETURN _id;
END;
$$;

CREATE FUNCTION public.join_group(_code text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _id uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para participar de um clube.'; END IF;
  SELECT id INTO _id FROM public.groups WHERE invite_code = upper(btrim(_code));
  IF _id IS NULL THEN RAISE EXCEPTION 'Código de convite não encontrado.'; END IF;
  INSERT INTO public.group_members (group_id, user_id, role) VALUES (_id, _uid, 'member')
  ON CONFLICT (group_id, user_id) DO NOTHING;
  RETURN _id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_group(text, text, text, text, boolean, boolean) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.join_group(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_group(text, text, text, text, boolean, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.join_group(text) TO authenticated, service_role;

-- ========== challenges ==========
CREATE TABLE public.challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  scoring_rule text NOT NULL CHECK (scoring_rule IN ('reading_days', 'total_amount', 'books_finished', 'streak')),
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  book_title text CHECK (book_title IS NULL OR char_length(btrim(book_title)) BETWEEN 1 AND 200),
  book_author text CHECK (book_author IS NULL OR char_length(book_author) <= 200),
  book_source text CHECK (book_source IS NULL OR book_source IN ('roulette', 'admin')),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on >= starts_on)
);
CREATE INDEX challenges_group_idx ON public.challenges (group_id, starts_on DESC);
CREATE INDEX challenges_created_by_idx ON public.challenges (created_by);
GRANT SELECT, INSERT, DELETE ON public.challenges TO authenticated;
GRANT UPDATE (name, starts_on, ends_on, book_title, book_author, book_source) ON public.challenges TO authenticated;
GRANT ALL ON public.challenges TO service_role;
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read challenges" ON public.challenges
  FOR SELECT TO authenticated USING (group_id IN (SELECT public.user_group_ids()));
CREATE POLICY "Admins create challenges" ON public.challenges
  FOR INSERT TO authenticated
  WITH CHECK (group_id IN (SELECT public.user_admin_group_ids()) AND created_by = (SELECT auth.uid()));
CREATE POLICY "Admins update challenges" ON public.challenges
  FOR UPDATE TO authenticated
  USING (group_id IN (SELECT public.user_admin_group_ids()))
  WITH CHECK (group_id IN (SELECT public.user_admin_group_ids()));
CREATE POLICY "Admins delete challenges" ON public.challenges
  FOR DELETE TO authenticated USING (group_id IN (SELECT public.user_admin_group_ids()));

-- ========== book nominations ==========
CREATE TABLE public.book_nominations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  author text NOT NULL DEFAULT '' CHECK (char_length(author) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (challenge_id, user_id)
);
CREATE INDEX book_nominations_user_idx ON public.book_nominations (user_id);
GRANT SELECT, INSERT, DELETE ON public.book_nominations TO authenticated;
GRANT UPDATE (title, author) ON public.book_nominations TO authenticated;
GRANT ALL ON public.book_nominations TO service_role;
ALTER TABLE public.book_nominations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read nominations" ON public.book_nominations
  FOR SELECT TO authenticated
  USING (challenge_id IN (SELECT c.id FROM public.challenges c WHERE c.group_id IN (SELECT public.user_group_ids())));
CREATE POLICY "Members nominate a book" ON public.book_nominations
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND challenge_id IN (SELECT c.id FROM public.challenges c WHERE c.group_id IN (SELECT public.user_group_ids()))
  );
CREATE POLICY "Members update own nomination" ON public.book_nominations
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Members delete own nomination" ON public.book_nominations
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE FUNCTION public.validate_book_nomination() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _format text;
  _book text;
BEGIN
  SELECT g.format, c.book_title INTO _format, _book
  FROM public.challenges c JOIN public.groups g ON g.id = c.group_id
  WHERE c.id = NEW.challenge_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Desafio não encontrado.'; END IF;
  IF _format <> 'shared' THEN RAISE EXCEPTION 'Indicações só existem em clubes de leitura conjunta.'; END IF;
  IF _book IS NOT NULL THEN RAISE EXCEPTION 'O livro deste desafio já foi escolhido.'; END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.validate_book_nomination() FROM public, anon, authenticated;
CREATE TRIGGER validate_book_nomination
  BEFORE INSERT OR UPDATE ON public.book_nominations
  FOR EACH ROW EXECUTE FUNCTION public.validate_book_nomination();

-- Roulette: only the group admin can draw.
CREATE FUNCTION public.draw_book(_challenge_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _group uuid;
  _book text;
  _nom record;
BEGIN
  SELECT c.group_id, c.book_title INTO _group, _book FROM public.challenges c WHERE c.id = _challenge_id;
  IF NOT FOUND OR _group NOT IN (SELECT public.user_admin_group_ids()) THEN
    RAISE EXCEPTION 'Somente o administrador do clube pode girar a roleta.';
  END IF;
  IF _book IS NOT NULL THEN RAISE EXCEPTION 'O livro deste desafio já foi escolhido.'; END IF;
  SELECT n.id, n.title, n.author INTO _nom
  FROM public.book_nominations n WHERE n.challenge_id = _challenge_id
  ORDER BY random() LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não há livros indicados para sortear.'; END IF;
  UPDATE public.challenges
  SET book_title = _nom.title, book_author = nullif(_nom.author, ''), book_source = 'roulette'
  WHERE id = _challenge_id;
  RETURN _nom.id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.draw_book(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.draw_book(uuid) TO authenticated, service_role;

-- ========== check-ins ==========
CREATE TABLE public.check_ins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount integer NOT NULL CHECK (amount BETWEEN 1 AND 5000),
  read_on date NOT NULL DEFAULT current_date,
  book_title text NOT NULL DEFAULT '' CHECK (char_length(book_title) <= 200),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX check_ins_challenge_user_day_idx ON public.check_ins (challenge_id, user_id, read_on);
CREATE INDEX check_ins_challenge_recent_idx ON public.check_ins (challenge_id, created_at DESC);
CREATE INDEX check_ins_user_idx ON public.check_ins (user_id);
GRANT SELECT, INSERT, DELETE ON public.check_ins TO authenticated;
GRANT ALL ON public.check_ins TO service_role;
ALTER TABLE public.check_ins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own check-ins, others only when pace is visible" ON public.check_ins
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR challenge_id IN (
      SELECT c.id FROM public.challenges c JOIN public.groups g ON g.id = c.group_id
      WHERE g.pace_visible AND g.id IN (SELECT public.user_group_ids())
    )
  );
CREATE POLICY "Members add own check-ins" ON public.check_ins
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND challenge_id IN (SELECT c.id FROM public.challenges c WHERE c.group_id IN (SELECT public.user_group_ids()))
  );
CREATE POLICY "Members delete own check-ins" ON public.check_ins
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE FUNCTION public.validate_check_in() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _c record;
BEGIN
  SELECT c.starts_on, c.ends_on, c.book_title, g.format INTO _c
  FROM public.challenges c JOIN public.groups g ON g.id = c.group_id
  WHERE c.id = NEW.challenge_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Desafio não encontrado.'; END IF;
  IF _c.format = 'shared' AND _c.book_title IS NULL THEN
    RAISE EXCEPTION 'O livro deste desafio ainda não foi escolhido.';
  END IF;
  IF NEW.read_on < _c.starts_on OR NEW.read_on > _c.ends_on THEN
    RAISE EXCEPTION 'A data da leitura precisa estar dentro do período do desafio.';
  END IF;
  IF NEW.read_on > current_date + 1 THEN
    RAISE EXCEPTION 'Não é possível registrar leitura em uma data futura.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.validate_check_in() FROM public, anon, authenticated;
CREATE TRIGGER validate_check_in
  BEFORE INSERT ON public.check_ins
  FOR EACH ROW EXECUTE FUNCTION public.validate_check_in();

-- ========== completed books ==========
CREATE TABLE public.completed_books (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  author text NOT NULL DEFAULT '' CHECK (char_length(author) <= 200),
  finished_on date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX completed_books_unique_idx ON public.completed_books (challenge_id, user_id, lower(btrim(title)));
CREATE INDEX completed_books_user_idx ON public.completed_books (user_id);
GRANT SELECT, INSERT, DELETE ON public.completed_books TO authenticated;
GRANT ALL ON public.completed_books TO service_role;
ALTER TABLE public.completed_books ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own finished books, others only when pace is visible" ON public.completed_books
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR challenge_id IN (
      SELECT c.id FROM public.challenges c JOIN public.groups g ON g.id = c.group_id
      WHERE g.pace_visible AND g.id IN (SELECT public.user_group_ids())
    )
  );
CREATE POLICY "Members add own finished books" ON public.completed_books
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND challenge_id IN (SELECT c.id FROM public.challenges c WHERE c.group_id IN (SELECT public.user_group_ids()))
  );
CREATE POLICY "Members delete own finished books" ON public.completed_books
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE FUNCTION public.validate_completed_book() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _c record;
BEGIN
  SELECT c.starts_on, c.ends_on, c.book_title, c.book_author, g.format INTO _c
  FROM public.challenges c JOIN public.groups g ON g.id = c.group_id
  WHERE c.id = NEW.challenge_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Desafio não encontrado.'; END IF;
  IF _c.format = 'shared' THEN
    IF _c.book_title IS NULL THEN RAISE EXCEPTION 'O livro deste desafio ainda não foi escolhido.'; END IF;
    NEW.title := _c.book_title;
    NEW.author := coalesce(_c.book_author, '');
  END IF;
  IF NEW.finished_on < _c.starts_on OR NEW.finished_on > _c.ends_on THEN
    RAISE EXCEPTION 'A data de conclusão precisa estar dentro do período do desafio.';
  END IF;
  IF NEW.finished_on > current_date + 1 THEN
    RAISE EXCEPTION 'Não é possível concluir um livro em uma data futura.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.validate_completed_book() FROM public, anon, authenticated;
CREATE TRIGGER validate_completed_book
  BEFORE INSERT ON public.completed_books
  FOR EACH ROW EXECUTE FUNCTION public.validate_completed_book();

-- ========== comments ==========
CREATE TABLE public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX comments_group_recent_idx ON public.comments (group_id, created_at DESC);
CREATE INDEX comments_user_idx ON public.comments (user_id);
GRANT SELECT, INSERT, DELETE ON public.comments TO authenticated;
GRANT ALL ON public.comments TO service_role;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own comments, others only when comments are visible" ON public.comments
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR group_id IN (
      SELECT g.id FROM public.groups g
      WHERE g.comments_visible AND g.id IN (SELECT public.user_group_ids())
    )
  );
CREATE POLICY "Members add own comments" ON public.comments
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND group_id IN (SELECT public.user_group_ids()));
CREATE POLICY "Members delete own comments" ON public.comments
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

-- ========== stats (respect pace visibility) ==========
CREATE FUNCTION public.challenge_member_stats(_challenge_id uuid)
RETURNS TABLE (user_id uuid, name text, avatar_url text, total_amount bigint, read_days date[], books_finished bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH ch AS (
    SELECT c.id, c.group_id, g.pace_visible
    FROM public.challenges c JOIN public.groups g ON g.id = c.group_id
    WHERE c.id = _challenge_id AND c.group_id IN (SELECT public.user_group_ids())
  )
  SELECT m.user_id, p.name, p.avatar_url,
    coalesce((SELECT sum(ci.amount) FROM public.check_ins ci
              WHERE ci.challenge_id = ch.id AND ci.user_id = m.user_id), 0)::bigint,
    coalesce((SELECT array_agg(DISTINCT ci.read_on ORDER BY ci.read_on) FROM public.check_ins ci
              WHERE ci.challenge_id = ch.id AND ci.user_id = m.user_id), '{}'::date[]),
    (SELECT count(*) FROM public.completed_books b
     WHERE b.challenge_id = ch.id AND b.user_id = m.user_id)::bigint
  FROM ch
  JOIN public.group_members m ON m.group_id = ch.group_id
  JOIN public.profiles p ON p.id = m.user_id
  WHERE ch.pace_visible OR m.user_id = auth.uid()
$$;

CREATE FUNCTION public.challenge_group_stats(_challenge_id uuid)
RETURNS TABLE (member_count bigint, active_readers bigint, total_amount bigint, reading_days bigint, books_finished bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH ch AS (
    SELECT c.id, c.group_id FROM public.challenges c
    WHERE c.id = _challenge_id AND c.group_id IN (SELECT public.user_group_ids())
  )
  SELECT
    (SELECT count(*) FROM public.group_members m WHERE m.group_id = ch.group_id)::bigint,
    (SELECT count(DISTINCT ci.user_id) FROM public.check_ins ci WHERE ci.challenge_id = ch.id)::bigint,
    coalesce((SELECT sum(ci.amount) FROM public.check_ins ci WHERE ci.challenge_id = ch.id), 0)::bigint,
    (SELECT count(*) FROM (SELECT DISTINCT ci.user_id, ci.read_on FROM public.check_ins ci
                           WHERE ci.challenge_id = ch.id) d)::bigint,
    (SELECT count(*) FROM public.completed_books b WHERE b.challenge_id = ch.id)::bigint
  FROM ch
$$;
REVOKE EXECUTE ON FUNCTION public.challenge_member_stats(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.challenge_group_stats(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.challenge_member_stats(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.challenge_group_stats(uuid) TO authenticated, service_role;

-- ========== avatar storage: each user manages files in their own folder ==========
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users read own avatar files" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Users upload own avatar" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Users replace own avatar" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Users delete own avatar" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);