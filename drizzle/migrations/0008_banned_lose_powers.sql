CREATE OR REPLACE FUNCTION public.has_perm(_uid uuid, _perm text)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT public.is_member(_uid) AND (public.has_role(_uid, 'admin') OR EXISTS (
    SELECT 1 FROM public.member_roles mr JOIN public.custom_roles r ON r.id = mr.role_id
    WHERE mr.user_id = _uid AND CASE _perm
      WHEN 'manage_channels' THEN r.perm_manage_channels
      WHEN 'delete_messages' THEN r.perm_delete_messages
      WHEN 'ban' THEN r.perm_ban
      WHEN 'mute' THEN r.perm_mute
      WHEN 'post_locked' THEN r.perm_post_locked
      ELSE false END))
$function$;

DROP POLICY IF EXISTS "delete own or moderate" ON public.messages;
CREATE POLICY "delete own or moderate" ON public.messages FOR DELETE TO authenticated
USING (public.is_member(auth.uid()) AND ((auth.uid() = user_id) OR public.has_perm(auth.uid(), 'delete_messages') OR public.has_role(auth.uid(), 'moderator')));

DROP POLICY IF EXISTS "update own profile" ON public.profiles;
CREATE POLICY "update own profile" ON public.profiles FOR UPDATE TO authenticated
USING (auth.uid() = id AND public.is_member(auth.uid()))
WITH CHECK (auth.uid() = id AND public.is_member(auth.uid()));

CREATE OR REPLACE FUNCTION public.guard_channel_lock()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    IF TG_OP = 'UPDATE' AND NEW.admin_only_post IS DISTINCT FROM OLD.admin_only_post THEN
      RAISE EXCEPTION 'Only the owner can change channel lock';
    END IF;
    IF TG_OP = 'DELETE' AND OLD.admin_only_post THEN
      RAISE EXCEPTION 'Only the owner can delete locked channels';
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
DROP TRIGGER IF EXISTS guard_channel_lock ON public.channels;
CREATE TRIGGER guard_channel_lock BEFORE UPDATE OR DELETE ON public.channels
FOR EACH ROW EXECUTE FUNCTION public.guard_channel_lock();