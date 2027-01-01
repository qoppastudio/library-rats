-- Andamento do livro: cada pessoa informa a edição e as páginas dela.
-- O registro é a página atual; o ranking usa % (página / total da edição).

ALTER TABLE public.groups DROP CONSTRAINT IF EXISTS groups_unit_check;
ALTER TABLE public.groups
  ADD CONSTRAINT groups_unit_check CHECK (unit IN ('pages', 'minutes', 'progress'));

CREATE TABLE public.challenge_editions (
  challenge_id uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  total_pages integer NOT NULL CHECK (total_pages BETWEEN 1 AND 5000),
  edition text NOT NULL CHECK (char_length(btrim(edition)) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (challenge_id, user_id)
);
CREATE INDEX challenge_editions_user_idx ON public.challenge_editions (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.challenge_editions TO authenticated;
GRANT ALL ON public.challenge_editions TO service_role;
ALTER TABLE public.challenge_editions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own edition, others only when pace is visible" ON public.challenge_editions
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR challenge_id IN (
      SELECT c.id FROM public.challenges c JOIN public.groups g ON g.id = c.group_id
      WHERE g.pace_visible AND g.id IN (SELECT public.user_group_ids())
    )
  );
CREATE POLICY "Members add own edition" ON public.challenge_editions
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND challenge_id IN (SELECT c.id FROM public.challenges c WHERE c.group_id IN (SELECT public.user_group_ids()))
  );
CREATE POLICY "Members update own edition" ON public.challenge_editions
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Members delete own edition" ON public.challenge_editions
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE FUNCTION public.validate_challenge_edition() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _unit text;
  _max integer;
BEGIN
  SELECT g.unit INTO _unit
  FROM public.challenges c JOIN public.groups g ON g.id = c.group_id
  WHERE c.id = NEW.challenge_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Desafio não encontrado.'; END IF;
  IF _unit <> 'progress' THEN
    RAISE EXCEPTION 'Edição do livro só entra em clubes de andamento.';
  END IF;
  NEW.edition := btrim(NEW.edition);
  NEW.updated_at := now();
  SELECT coalesce(max(ci.amount), 0) INTO _max
  FROM public.check_ins ci
  WHERE ci.challenge_id = NEW.challenge_id AND ci.user_id = NEW.user_id;
  IF _max > NEW.total_pages THEN
    RAISE EXCEPTION 'Sua edição tem menos páginas do que você já registrou.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.validate_challenge_edition() FROM public, anon, authenticated;
CREATE TRIGGER validate_challenge_edition
  BEFORE INSERT OR UPDATE ON public.challenge_editions
  FOR EACH ROW EXECUTE FUNCTION public.validate_challenge_edition();

CREATE OR REPLACE FUNCTION public.create_group(
  _name text, _description text, _format text, _unit text,
  _pace_visible boolean, _comments_visible boolean
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _id uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para criar um clube.'; END IF;
  IF _unit NOT IN ('pages', 'minutes', 'progress') THEN
    RAISE EXCEPTION 'Escolha páginas, minutos ou andamento do livro.';
  END IF;
  INSERT INTO public.groups (name, description, format, unit, pace_visible, comments_visible, created_by)
  VALUES (btrim(_name), coalesce(_description, ''), _format, _unit,
          coalesce(_pace_visible, true), coalesce(_comments_visible, true), _uid)
  RETURNING id INTO _id;
  INSERT INTO public.group_members (group_id, user_id, role) VALUES (_id, _uid, 'admin');
  RETURN _id;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_check_in() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _c record;
  _pages integer;
BEGIN
  SELECT c.starts_on, c.ends_on, c.book_title, g.format, g.unit INTO _c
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
  IF _c.unit = 'progress' THEN
    SELECT e.total_pages INTO _pages
    FROM public.challenge_editions e
    WHERE e.challenge_id = NEW.challenge_id AND e.user_id = NEW.user_id;
    IF _pages IS NULL THEN
      RAISE EXCEPTION 'Informe as páginas e a edição do seu livro antes de registrar.';
    END IF;
    IF NEW.amount < 1 OR NEW.amount > _pages THEN
      RAISE EXCEPTION 'Informe a página atual, de 1 a %.', _pages;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.challenge_member_stats(_challenge_id uuid)
RETURNS TABLE (user_id uuid, name text, avatar_url text, total_amount bigint, read_days date[], books_finished bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH ch AS (
    SELECT c.id, c.group_id, g.pace_visible, g.unit
    FROM public.challenges c JOIN public.groups g ON g.id = c.group_id
    WHERE c.id = _challenge_id AND c.group_id IN (SELECT public.user_group_ids())
  )
  SELECT m.user_id, p.name, p.avatar_url,
    coalesce((
      SELECT CASE
        WHEN ch.unit = 'progress' THEN (
          SELECT round(100.0 * ci.amount / e.total_pages)
          FROM public.check_ins ci
          JOIN public.challenge_editions e
            ON e.challenge_id = ci.challenge_id AND e.user_id = ci.user_id
          WHERE ci.challenge_id = ch.id AND ci.user_id = m.user_id
          ORDER BY ci.read_on DESC, ci.created_at DESC
          LIMIT 1
        )
        ELSE (
          SELECT sum(ci.amount) FROM public.check_ins ci
          WHERE ci.challenge_id = ch.id AND ci.user_id = m.user_id
        )
      END
    ), 0)::bigint,
    coalesce((SELECT array_agg(DISTINCT ci.read_on ORDER BY ci.read_on) FROM public.check_ins ci
              WHERE ci.challenge_id = ch.id AND ci.user_id = m.user_id), '{}'::date[]),
    (SELECT count(*) FROM public.completed_books b
     WHERE b.challenge_id = ch.id AND b.user_id = m.user_id)::bigint
  FROM ch
  JOIN public.group_members m ON m.group_id = ch.group_id
  JOIN public.profiles p ON p.id = m.user_id
  WHERE ch.pace_visible OR m.user_id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.challenge_group_stats(_challenge_id uuid)
RETURNS TABLE (member_count bigint, active_readers bigint, total_amount bigint, reading_days bigint, books_finished bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH ch AS (
    SELECT c.id, c.group_id, g.unit
    FROM public.challenges c JOIN public.groups g ON g.id = c.group_id
    WHERE c.id = _challenge_id AND c.group_id IN (SELECT public.user_group_ids())
  )
  SELECT
    (SELECT count(*) FROM public.group_members m WHERE m.group_id = ch.group_id)::bigint,
    (SELECT count(DISTINCT ci.user_id) FROM public.check_ins ci WHERE ci.challenge_id = ch.id)::bigint,
    coalesce((
      SELECT CASE
        WHEN ch.unit = 'progress' THEN (
          SELECT round(avg(round(100.0 * latest.amount / latest.total_pages)))
          FROM (
            SELECT DISTINCT ON (ci.user_id) ci.amount, e.total_pages
            FROM public.check_ins ci
            JOIN public.challenge_editions e
              ON e.challenge_id = ci.challenge_id AND e.user_id = ci.user_id
            WHERE ci.challenge_id = ch.id
            ORDER BY ci.user_id, ci.read_on DESC, ci.created_at DESC
          ) latest
        )
        ELSE (SELECT sum(ci.amount) FROM public.check_ins ci WHERE ci.challenge_id = ch.id)
      END
    ), 0)::bigint,
    (SELECT count(*) FROM (SELECT DISTINCT ci.user_id, ci.read_on FROM public.check_ins ci
                           WHERE ci.challenge_id = ch.id) d)::bigint,
    (SELECT count(*) FROM public.completed_books b WHERE b.challenge_id = ch.id)::bigint
  FROM ch
$$;

CREATE OR REPLACE FUNCTION public.complete_book_from_progress() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _c record;
  _pages integer;
  _title text;
  _author text;
BEGIN
  SELECT g.unit, g.format, c.book_title, c.book_author INTO _c
  FROM public.challenges c JOIN public.groups g ON g.id = c.group_id
  WHERE c.id = NEW.challenge_id;
  IF NOT FOUND OR _c.unit <> 'progress' THEN
    RETURN NEW;
  END IF;
  SELECT e.total_pages INTO _pages
  FROM public.challenge_editions e
  WHERE e.challenge_id = NEW.challenge_id AND e.user_id = NEW.user_id;
  IF _pages IS NULL OR NEW.amount < _pages THEN
    RETURN NEW;
  END IF;
  IF _c.format = 'shared' THEN
    IF _c.book_title IS NULL THEN RETURN NEW; END IF;
    _title := _c.book_title;
    _author := coalesce(_c.book_author, '');
  ELSE
    _title := nullif(btrim(NEW.book_title), '');
    IF _title IS NULL THEN RETURN NEW; END IF;
    _author := '';
  END IF;
  INSERT INTO public.completed_books (challenge_id, user_id, title, author, finished_on)
  VALUES (NEW.challenge_id, NEW.user_id, _title, _author, NEW.read_on)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS complete_book_from_progress ON public.check_ins;
CREATE TRIGGER complete_book_from_progress
  AFTER INSERT ON public.check_ins
  FOR EACH ROW EXECUTE FUNCTION public.complete_book_from_progress();

REVOKE EXECUTE ON FUNCTION public.complete_book_from_progress() FROM public, anon, authenticated;
