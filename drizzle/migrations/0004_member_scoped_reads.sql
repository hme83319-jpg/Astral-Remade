CREATE OR REPLACE FUNCTION public.is_member(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ select _uid is not null and exists (select 1 from public.profiles where id = _uid) $$;
REVOKE EXECUTE ON FUNCTION public.is_member(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.is_member(uuid) TO authenticated;
DROP POLICY IF EXISTS "profiles readable by signed in" ON public.profiles;
CREATE POLICY "members read profiles" ON public.profiles FOR SELECT TO authenticated USING (public.is_member(auth.uid()));
DROP POLICY IF EXISTS "roles readable by signed in" ON public.user_roles;
CREATE POLICY "members read roles" ON public.user_roles FOR SELECT TO authenticated USING (public.is_member(auth.uid()));
DROP POLICY IF EXISTS "channels readable" ON public.channels;
CREATE POLICY "members read channels" ON public.channels FOR SELECT TO authenticated USING (public.is_member(auth.uid()));
DROP POLICY IF EXISTS "messages readable" ON public.messages;
CREATE POLICY "members read messages" ON public.messages FOR SELECT TO authenticated USING (public.is_member(auth.uid()));
DROP POLICY IF EXISTS "profile media signed in read" ON storage.objects;
CREATE POLICY "profile media owner or displayed read" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'profile-media' AND (
    (storage.foldername(name))[1] = (select auth.uid()::text)
    OR (public.is_member(auth.uid()) AND exists (select 1 from public.profiles p where p.avatar_url = storage.objects.name or p.banner_url = storage.objects.name))
  ));