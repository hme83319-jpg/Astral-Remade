CREATE OR REPLACE FUNCTION public.is_member(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT _uid = auth.uid()
     AND EXISTS (SELECT 1 FROM public.profiles WHERE id = _uid)
     AND NOT EXISTS (SELECT 1 FROM public.bans WHERE user_id = _uid)
$$;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (_user_id = auth.uid() OR public.is_member(auth.uid()))
     AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
CREATE OR REPLACE FUNCTION public.is_muted(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (_uid = auth.uid() OR public.is_member(auth.uid()))
     AND EXISTS (SELECT 1 FROM public.mutes WHERE user_id = _uid AND until > now())
$$;
REVOKE EXECUTE ON FUNCTION public.is_member(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_muted(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_member(uuid), public.has_role(uuid, app_role), public.is_muted(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "profile media owner or displayed read" ON storage.objects;
CREATE POLICY "profile media owner or displayed read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'profile-media' AND (select public.is_member((select auth.uid()))) AND (
  (storage.foldername(name))[1] = (select auth.uid())::text
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.avatar_url = objects.name OR p.banner_url = objects.name)
));