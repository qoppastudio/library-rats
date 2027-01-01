-- Convites por e-mail: admin envia, a pessoa aceita com o mesmo endereço.

CREATE TABLE IF NOT EXISTS public.group_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (
    char_length(email) BETWEEN 3 AND 254
    AND email = lower(email)
    AND email ~* '^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$'
  ),
  token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  invited_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  accepted_at timestamptz,
  accepted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS group_invites_group_created_idx ON public.group_invites (group_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS group_invites_pending_email_idx
  ON public.group_invites (group_id, email)
  WHERE status = 'pending';

GRANT SELECT ON public.group_invites TO authenticated;
GRANT ALL ON public.group_invites TO service_role;
ALTER TABLE public.group_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read invites of their groups" ON public.group_invites;
CREATE POLICY "Admins read invites of their groups" ON public.group_invites
  FOR SELECT TO authenticated
  USING (group_id IN (SELECT public.user_admin_group_ids()));

CREATE OR REPLACE FUNCTION public.invite_to_group(_group_id uuid, _email text)
RETURNS TABLE (id uuid, token uuid, email text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _clean text := lower(btrim(_email));
  _existing uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para convidar.'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.group_members
    WHERE group_id = _group_id AND user_id = _uid AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Só quem administra o clube pode enviar convites.';
  END IF;
  IF _clean !~ '^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$' OR char_length(_clean) > 254 THEN
    RAISE EXCEPTION 'E-mail inválido.';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.group_members m
    JOIN auth.users u ON u.id = m.user_id
    WHERE m.group_id = _group_id AND lower(u.email) = _clean
  ) THEN
    RAISE EXCEPTION 'Esta pessoa já participa do clube.';
  END IF;

  SELECT i.id INTO _existing
  FROM public.group_invites i
  WHERE i.group_id = _group_id AND i.email = _clean AND i.status = 'pending'
  LIMIT 1;

  IF _existing IS NOT NULL THEN
    RETURN QUERY
    UPDATE public.group_invites
    SET expires_at = now() + interval '14 days',
        token = gen_random_uuid(),
        invited_by = _uid
    WHERE public.group_invites.id = _existing
    RETURNING public.group_invites.id, public.group_invites.token, public.group_invites.email;
    RETURN;
  END IF;

  RETURN QUERY
  INSERT INTO public.group_invites (group_id, email, invited_by)
  VALUES (_group_id, _clean, _uid)
  RETURNING public.group_invites.id, public.group_invites.token, public.group_invites.email;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_group_invite(_invite_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _n int;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta.'; END IF;
  UPDATE public.group_invites
  SET status = 'cancelled'
  WHERE id = _invite_id
    AND status = 'pending'
    AND group_id IN (SELECT public.user_admin_group_ids());
  GET DIAGNOSTICS _n = ROW_COUNT;
  IF _n = 0 THEN RAISE EXCEPTION 'Convite não encontrado.'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.peek_group_invite(_token uuid)
RETURNS TABLE (group_name text, email text, status text, expires_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    g.name,
    i.email,
    CASE
      WHEN i.status = 'pending' AND i.expires_at < now() THEN 'expired'
      ELSE i.status
    END,
    i.expires_at
  FROM public.group_invites i
  JOIN public.groups g ON g.id = i.group_id
  WHERE i.token = _token
$$;

CREATE OR REPLACE FUNCTION public.accept_group_invite(_token uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _email text;
  _inv public.group_invites%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para aceitar o convite.'; END IF;

  SELECT lower(btrim(coalesce(u.email, ''))) INTO _email
  FROM auth.users u WHERE u.id = _uid;

  IF _email IS NULL OR _email = '' THEN
    _email := lower(btrim(coalesce(auth.jwt() ->> 'email', '')));
  END IF;

  IF _email IS NULL OR _email = '' THEN
    SELECT lower(btrim(i.email)) INTO _email
    FROM auth.identities i
    WHERE i.user_id = _uid AND coalesce(i.email, '') <> ''
    LIMIT 1;
  END IF;

  IF _email IS NULL OR _email = '' THEN
    RAISE EXCEPTION 'Sua conta não tem e-mail. Entre com o endereço que recebeu o convite.';
  END IF;

  INSERT INTO public.profiles (id, name)
  VALUES (_uid, '')
  ON CONFLICT (id) DO NOTHING;

  SELECT * INTO _inv FROM public.group_invites WHERE token = _token;
  IF NOT FOUND THEN RAISE EXCEPTION 'Convite não encontrado.'; END IF;
  IF _inv.status = 'accepted' THEN
    INSERT INTO public.group_members (group_id, user_id, role)
    VALUES (_inv.group_id, _uid, 'member')
    ON CONFLICT (group_id, user_id) DO NOTHING;
    RETURN _inv.group_id;
  END IF;
  IF _inv.status <> 'pending' THEN RAISE EXCEPTION 'Este convite não está mais válido.'; END IF;
  IF _inv.expires_at < now() THEN RAISE EXCEPTION 'Este convite expirou.'; END IF;
  IF _inv.email <> _email THEN
    RAISE EXCEPTION 'Este convite foi enviado para outro e-mail. Entre com % para aceitar.', _inv.email;
  END IF;

  INSERT INTO public.group_members (group_id, user_id, role)
  VALUES (_inv.group_id, _uid, 'member')
  ON CONFLICT (group_id, user_id) DO NOTHING;

  UPDATE public.group_invites
  SET status = 'accepted', accepted_at = now(), accepted_by = _uid
  WHERE id = _inv.id AND status = 'pending';

  RETURN _inv.group_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.invite_to_group(uuid, text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_group_invite(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.accept_group_invite(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.peek_group_invite(uuid) FROM public;

GRANT EXECUTE ON FUNCTION public.invite_to_group(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cancel_group_invite(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.accept_group_invite(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.peek_group_invite(uuid) TO anon, authenticated, service_role;
