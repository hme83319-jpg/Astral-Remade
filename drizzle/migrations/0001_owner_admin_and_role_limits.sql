INSERT INTO public.user_roles (user_id, role) VALUES ('67798cef-bc47-469b-b5db-335ee292c600','admin') ON CONFLICT DO NOTHING;
DROP POLICY IF EXISTS "admins grant roles" ON public.user_roles;
DROP POLICY IF EXISTS "admins revoke roles" ON public.user_roles;
CREATE POLICY "admins grant moderator" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin') AND role = 'moderator');
CREATE POLICY "admins revoke moderator" ON public.user_roles FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin') AND role = 'moderator');