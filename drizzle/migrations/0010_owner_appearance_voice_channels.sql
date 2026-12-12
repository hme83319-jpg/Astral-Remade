ALTER TABLE public.channels ADD COLUMN kind text NOT NULL DEFAULT 'text' CHECK (kind IN ('text','voice'));
CREATE TABLE public.owner_role_settings (id boolean PRIMARY KEY DEFAULT true CHECK (id), name text NOT NULL DEFAULT 'Owner' CHECK (length(trim(name)) BETWEEN 1 AND 32), color text NOT NULL DEFAULT '#fbbf24' CHECK (color ~ '^#[0-9a-fA-F]{6}$'), color_end text CHECK (color_end ~ '^#[0-9a-fA-F]{6}$'), shine boolean NOT NULL DEFAULT false, glow boolean NOT NULL DEFAULT false);
GRANT SELECT, UPDATE ON public.owner_role_settings TO authenticated;
GRANT ALL ON public.owner_role_settings TO service_role;
ALTER TABLE public.owner_role_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read owner appearance" ON public.owner_role_settings FOR SELECT TO authenticated USING ((select public.is_member((select auth.uid()))));
CREATE POLICY "owner edits appearance" ON public.owner_role_settings FOR UPDATE TO authenticated USING ((select public.is_member((select auth.uid()))) AND (select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.is_member((select auth.uid()))) AND (select public.has_role((select auth.uid()),'admin')));
INSERT INTO public.owner_role_settings(id) VALUES (true);
CREATE TABLE public.voice_sessions (id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, channel_id uuid NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.voice_sessions TO authenticated;
GRANT ALL ON public.voice_sessions TO service_role;
ALTER TABLE public.voice_sessions ENABLE ROW LEVEL SECURITY;
CREATE INDEX voice_sessions_channel_idx ON public.voice_sessions(channel_id,updated_at);
CREATE INDEX voice_sessions_user_idx ON public.voice_sessions(user_id);
CREATE POLICY "members read voice sessions" ON public.voice_sessions FOR SELECT TO authenticated USING ((select public.is_member((select auth.uid()))));
CREATE TABLE public.voice_signals (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, sender_id uuid NOT NULL REFERENCES public.voice_sessions(id) ON DELETE CASCADE, receiver_id uuid NOT NULL REFERENCES public.voice_sessions(id) ON DELETE CASCADE, payload jsonb NOT NULL CHECK (octet_length(payload::text) < 20000), created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.voice_signals TO service_role;
ALTER TABLE public.voice_signals ENABLE ROW LEVEL SECURITY;
CREATE INDEX voice_signals_receiver_idx ON public.voice_signals(receiver_id,id);
CREATE INDEX voice_signals_sender_idx ON public.voice_signals(sender_id);
CREATE OR REPLACE FUNCTION public.voice_sync(_session uuid, _channel uuid, _leave boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result jsonb;
BEGIN
 IF _leave THEN
   DELETE FROM public.voice_sessions WHERE id=_session AND user_id=auth.uid();
   RETURN '{}'::jsonb;
 END IF;
 IF NOT public.is_member(auth.uid()) OR public.is_muted(auth.uid()) THEN RAISE EXCEPTION 'Voice access denied'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.channels WHERE id=_channel AND kind='voice') THEN RAISE EXCEPTION 'Voice channel not found'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(_channel::text));
 DELETE FROM public.voice_sessions WHERE channel_id=_channel AND updated_at < now()-interval '15 seconds';
 DELETE FROM public.voice_signals WHERE created_at < now()-interval '30 seconds' AND receiver_id IN (SELECT id FROM public.voice_sessions WHERE channel_id=_channel);
 IF EXISTS (SELECT 1 FROM public.voice_sessions WHERE id=_session AND (user_id<>auth.uid() OR channel_id<>_channel)) THEN RAISE EXCEPTION 'Invalid voice session'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.voice_sessions WHERE id=_session) AND (SELECT count(*) FROM public.voice_sessions WHERE channel_id=_channel)>=6 THEN RAISE EXCEPTION 'Voice channel is full (6 connections)'; END IF;
 INSERT INTO public.voice_sessions(id,user_id,channel_id) VALUES (_session,auth.uid(),_channel) ON CONFLICT (id) DO UPDATE SET updated_at=now();
 SELECT jsonb_build_object('members',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'user_id',user_id)) FROM public.voice_sessions WHERE channel_id=_channel AND updated_at>=now()-interval '15 seconds'),'[]'::jsonb),'signals',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'sender_id',sender_id,'payload',payload) ORDER BY id) FROM public.voice_signals WHERE receiver_id=_session),'[]'::jsonb)) INTO result;
 DELETE FROM public.voice_signals WHERE receiver_id=_session;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.voice_send(_session uuid,_receiver uuid,_payload jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF NOT public.is_member(auth.uid()) OR public.is_muted(auth.uid()) THEN RAISE EXCEPTION 'Voice access denied'; END IF;
 IF octet_length(_payload::text)>=20000 OR _payload->>'type' NOT IN ('offer','answer','candidate') THEN RAISE EXCEPTION 'Invalid signal'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.voice_sessions s JOIN public.voice_sessions r ON r.channel_id=s.channel_id WHERE s.id=_session AND s.user_id=auth.uid() AND r.id=_receiver AND s.id<>r.id AND s.updated_at>=now()-interval '15 seconds' AND r.updated_at>=now()-interval '15 seconds') THEN RAISE EXCEPTION 'Invalid receiver'; END IF;
 INSERT INTO public.voice_signals(sender_id,receiver_id,payload) VALUES (_session,_receiver,_payload);
END $$;
REVOKE ALL ON FUNCTION public.voice_sync(uuid,uuid,boolean),public.voice_send(uuid,uuid,jsonb) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.voice_sync(uuid,uuid,boolean),public.voice_send(uuid,uuid,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.guard_text_messages() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$ BEGIN IF NOT EXISTS (SELECT 1 FROM public.channels WHERE id=NEW.channel_id AND kind='text') THEN RAISE EXCEPTION 'Messages require a text channel'; END IF; RETURN NEW; END $$;
CREATE TRIGGER guard_text_messages BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.guard_text_messages();