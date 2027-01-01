-- Sair do clube ou remover participante: só apaga group_members. A conta em auth.users permanece.

CREATE OR REPLACE FUNCTION public.leave_group(_group_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _role text;
  _admins int;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta.'; END IF;

  SELECT role INTO _role
  FROM public.group_members
  WHERE group_id = _group_id AND user_id = _uid;

  IF _role IS NULL THEN RAISE EXCEPTION 'Você não está neste clube.'; END IF;

  IF _role = 'admin' THEN
    SELECT count(*)::int INTO _admins
    FROM public.group_members
    WHERE group_id = _group_id AND role = 'admin';
    IF _admins <= 1 THEN
      RAISE EXCEPTION 'Quem administra não pode sair sendo a única pessoa com esse papel. Passe a administração ou apague o clube.';
    END IF;
  END IF;

  DELETE FROM public.group_members
  WHERE group_id = _group_id AND user_id = _uid;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_group_member(_group_id uuid, _user_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _target_role text;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta.'; END IF;
  IF _user_id = _uid THEN
    RAISE EXCEPTION 'Para sair do clube, use a opção de sair.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.group_members
    WHERE group_id = _group_id AND user_id = _uid AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Só quem administra o clube pode remover participantes.';
  END IF;

  SELECT role INTO _target_role
  FROM public.group_members
  WHERE group_id = _group_id AND user_id = _user_id;

  IF _target_role IS NULL THEN RAISE EXCEPTION 'Esta pessoa não está neste clube.'; END IF;
  IF _target_role = 'admin' THEN
    RAISE EXCEPTION 'Não é possível remover quem administra o clube.';
  END IF;

  DELETE FROM public.group_members
  WHERE group_id = _group_id AND user_id = _user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.leave_group(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.remove_group_member(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.leave_group(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.remove_group_member(uuid, uuid) TO authenticated, service_role;
