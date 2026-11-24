CREATE TABLE public.custom_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 32),
  color text NOT NULL DEFAULT '#9ca3af',
  perm_manage_channels boolean NOT NULL DEFAULT false,
  perm_delete_messages boolean NOT NULL DEFAULT false,
  perm_ban boolean NOT NULL DEFAULT false,
  perm_mute boolean NOT NULL DEFAULT false,
  perm_post_locked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.member_roles (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES public.custom_roles(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
);
CREATE TABLE public.bans (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  banned_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.mutes (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  until timestamptz NOT NULL,
  muted_by uuid
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_roles, public.member_roles, public.bans, public.mutes TO authenticated;
GRANT ALL ON public.custom_roles, public.member_roles, public.bans, public.mutes TO service_role;
GRANT UPDATE ON public.channels TO authenticated;

CREATE OR REPLACE FUNCTION public.has_perm(_uid uuid, _perm text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_uid, 'admin') OR EXISTS (
    SELECT 1 FROM public.member_roles mr JOIN public.custom_roles r ON r.id = mr.role_id
    WHERE mr.user_id = _uid AND CASE _perm
      WHEN 'manage_channels' THEN r.perm_manage_channels
      WHEN 'delete_messages' THEN r.perm_delete_messages
      WHEN 'ban' THEN r.perm_ban
      WHEN 'mute' THEN r.perm_mute
      WHEN 'post_locked' THEN r.perm_post_locked
      ELSE false END)
$$;
CREATE OR REPLACE FUNCTION public.is_member(_uid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _uid)
     AND NOT EXISTS (SELECT 1 FROM public.bans WHERE user_id = _uid)
$$;
CREATE OR REPLACE FUNCTION public.is_muted(_uid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.mutes WHERE user_id = _uid AND until > now())
$$;

ALTER TABLE public.custom_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mutes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members read custom roles" ON public.custom_roles FOR SELECT TO authenticated USING (public.is_member(auth.uid()));
CREATE POLICY "owner manages custom roles" ON public.custom_roles FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "members read member roles" ON public.member_roles FOR SELECT TO authenticated USING (public.is_member(auth.uid()));
CREATE POLICY "owner assigns roles" ON public.member_roles FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "owner removes roles" ON public.member_roles FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE POLICY "read bans" ON public.bans FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_perm(auth.uid(),'ban'));
CREATE POLICY "ban people" ON public.bans FOR INSERT TO authenticated WITH CHECK (public.has_perm(auth.uid(),'ban') AND NOT public.has_role(user_id,'admin') AND user_id <> auth.uid());
CREATE POLICY "unban people" ON public.bans FOR DELETE TO authenticated USING (public.has_perm(auth.uid(),'ban'));

CREATE POLICY "members read mutes" ON public.mutes FOR SELECT TO authenticated USING (public.is_member(auth.uid()));
CREATE POLICY "mute people" ON public.mutes FOR INSERT TO authenticated WITH CHECK (public.has_perm(auth.uid(),'mute') AND NOT public.has_role(user_id,'admin') AND user_id <> auth.uid());
CREATE POLICY "update mutes" ON public.mutes FOR UPDATE TO authenticated USING (public.has_perm(auth.uid(),'mute')) WITH CHECK (public.has_perm(auth.uid(),'mute') AND NOT public.has_role(user_id,'admin'));
CREATE POLICY "unmute people" ON public.mutes FOR DELETE TO authenticated USING (public.has_perm(auth.uid(),'mute'));

DROP POLICY "admins create channels" ON public.channels;
DROP POLICY "admins delete channels" ON public.channels;
CREATE POLICY "create channels" ON public.channels FOR INSERT TO authenticated WITH CHECK (public.has_perm(auth.uid(),'manage_channels'));
CREATE POLICY "edit channels" ON public.channels FOR UPDATE TO authenticated USING (public.has_perm(auth.uid(),'manage_channels')) WITH CHECK (public.has_perm(auth.uid(),'manage_channels'));
CREATE POLICY "delete channels" ON public.channels FOR DELETE TO authenticated USING (public.has_perm(auth.uid(),'manage_channels'));

DROP POLICY "post own messages" ON public.messages;
DROP POLICY "delete own or moderate" ON public.messages;
CREATE POLICY "post own messages" ON public.messages FOR INSERT TO authenticated WITH CHECK (
  auth.uid() = user_id AND public.is_member(auth.uid()) AND NOT public.is_muted(auth.uid())
  AND ((NOT (SELECT c.admin_only_post FROM public.channels c WHERE c.id = messages.channel_id)) OR public.has_perm(auth.uid(),'post_locked')));
CREATE POLICY "delete own or moderate" ON public.messages FOR DELETE TO authenticated USING (
  auth.uid() = user_id OR public.has_perm(auth.uid(),'delete_messages') OR public.has_role(auth.uid(),'moderator'));