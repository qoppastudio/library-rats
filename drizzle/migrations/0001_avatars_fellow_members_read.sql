DROP POLICY "Users read own avatar files" ON storage.objects;
CREATE POLICY "Users read own and fellow members' avatars" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (storage.foldername(name))[1] IN (
        SELECT gm.user_id::text FROM public.group_members gm
        WHERE gm.group_id IN (SELECT public.user_group_ids())
      )
    )
  );