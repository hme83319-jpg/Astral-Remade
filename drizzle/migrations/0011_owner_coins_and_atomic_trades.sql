CREATE TABLE public.trades (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 sender_id uuid NOT NULL REFERENCES public.profiles(id),
 recipient_id uuid NOT NULL REFERENCES public.profiles(id),
 sender_items text[] NOT NULL DEFAULT '{}',
 recipient_items text[] NOT NULL DEFAULT '{}',
 sender_coins integer NOT NULL DEFAULT 0 CHECK (sender_coins BETWEEN 0 AND 1000000000),
 recipient_coins integer NOT NULL DEFAULT 0 CHECK (recipient_coins BETWEEN 0 AND 1000000000),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','cancelled')),
 created_at timestamptz NOT NULL DEFAULT now(),
 resolved_at timestamptz,
 CHECK (sender_id <> recipient_id)
);
GRANT SELECT ON public.trades TO authenticated;
GRANT ALL ON public.trades TO service_role;
ALTER TABLE public.trades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants read trades" ON public.trades FOR SELECT TO authenticated USING ((select public.is_member((select auth.uid()))) AND ((select auth.uid()) = sender_id OR (select auth.uid()) = recipient_id));
CREATE INDEX trades_sender_created_idx ON public.trades(sender_id,created_at DESC,id);
CREATE INDEX trades_recipient_created_idx ON public.trades(recipient_id,created_at DESC,id);

CREATE OR REPLACE FUNCTION public.ensure_wallet() RETURNS public.wallets LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w public.wallets;
BEGIN
 IF NOT public.is_member(auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
 INSERT INTO public.wallets(user_id) VALUES (auth.uid()) ON CONFLICT DO NOTHING;
 SELECT * INTO w FROM public.wallets WHERE user_id=auth.uid() FOR UPDATE;
 RETURN w;
END $$;

CREATE FUNCTION public.owner_set_coins(_coins integer) RETURNS public.wallets LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE w public.wallets;
BEGIN
 IF NOT public.is_member(auth.uid()) OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Only the Owner can set their own coins'; END IF;
 IF _coins IS NULL OR _coins<0 OR _coins>1000000000 THEN RAISE EXCEPTION 'Coins must be a whole number from 0 to 1000000000'; END IF;
 w := public.ensure_wallet();
 UPDATE public.wallets SET coins=_coins WHERE user_id=auth.uid() RETURNING * INTO w;
 RETURN w;
END $$;

CREATE FUNCTION public.create_trade(_recipient uuid,_sender_items text[],_recipient_items text[],_sender_coins integer,_recipient_coins integer) RETURNS public.trades LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE t public.trades; a text[] := coalesce(_sender_items,'{}'); b text[] := coalesce(_recipient_items,'{}');
BEGIN
 IF NOT public.is_member(auth.uid()) OR NOT public.is_member(_recipient) OR _recipient IS NULL OR _recipient=auth.uid() THEN RAISE EXCEPTION 'Choose another active member'; END IF;
 IF _sender_coins IS NULL OR _recipient_coins IS NULL OR _sender_coins NOT BETWEEN 0 AND 1000000000 OR _recipient_coins NOT BETWEEN 0 AND 1000000000 THEN RAISE EXCEPTION 'Invalid coin amount'; END IF;
 IF cardinality(a)>20 OR cardinality(b)>20 OR array_position(a,NULL) IS NOT NULL OR array_position(b,NULL) IS NOT NULL OR cardinality(a)<>(SELECT count(DISTINCT x) FROM unnest(a) x) OR cardinality(b)<>(SELECT count(DISTINCT x) FROM unnest(b) x) THEN RAISE EXCEPTION 'Invalid item selection'; END IF;
 IF cardinality(a)+cardinality(b)=0 AND _sender_coins+_recipient_coins=0 THEN RAISE EXCEPTION 'Add items or coins to the offer'; END IF;
 IF EXISTS (SELECT 1 FROM unnest(a) x WHERE NOT EXISTS(SELECT 1 FROM public.inventory WHERE user_id=auth.uid() AND item_id=x) OR EXISTS(SELECT 1 FROM public.inventory WHERE user_id=_recipient AND item_id=x)) OR EXISTS (SELECT 1 FROM unnest(b) x WHERE NOT EXISTS(SELECT 1 FROM public.inventory WHERE user_id=_recipient AND item_id=x) OR EXISTS(SELECT 1 FROM public.inventory WHERE user_id=auth.uid() AND item_id=x)) THEN RAISE EXCEPTION 'An item is missing or already owned by its receiver'; END IF;
 IF coalesce((SELECT coins FROM public.wallets WHERE user_id=auth.uid()),100)<_sender_coins OR coalesce((SELECT coins FROM public.wallets WHERE user_id=_recipient),100)<_recipient_coins THEN RAISE EXCEPTION 'Not enough coins for this offer'; END IF;
 INSERT INTO public.trades(sender_id,recipient_id,sender_items,recipient_items,sender_coins,recipient_coins) VALUES(auth.uid(),_recipient,a,b,_sender_coins,_recipient_coins) RETURNING * INTO t;
 RETURN t;
END $$;

CREATE FUNCTION public.resolve_trade(_trade uuid,_action text) RETURNS public.trades LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE t public.trades; sw public.wallets; rw public.wallets; sn bigint; rn bigint;
BEGIN
 IF NOT public.is_member(auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
 SELECT * INTO t FROM public.trades WHERE id=_trade FOR UPDATE;
 IF NOT FOUND OR auth.uid() NOT IN (t.sender_id,t.recipient_id) THEN RAISE EXCEPTION 'Trade not found'; END IF;
 IF t.status<>'pending' THEN RAISE EXCEPTION 'This trade is already resolved'; END IF;
 IF _action='cancel' AND auth.uid()=t.sender_id THEN
  UPDATE public.trades SET status='cancelled',resolved_at=now() WHERE id=t.id RETURNING * INTO t;
 ELSIF _action='decline' AND auth.uid()=t.recipient_id THEN
  UPDATE public.trades SET status='declined',resolved_at=now() WHERE id=t.id RETURNING * INTO t;
 ELSIF _action='accept' AND auth.uid()=t.recipient_id THEN
  IF NOT public.is_member(t.sender_id) OR NOT public.is_member(t.recipient_id) THEN RAISE EXCEPTION 'Both traders must be active members'; END IF;
  INSERT INTO public.wallets(user_id) SELECT x FROM unnest(ARRAY[t.sender_id,t.recipient_id]) x ORDER BY x ON CONFLICT DO NOTHING;
  PERFORM user_id FROM public.wallets WHERE user_id IN(t.sender_id,t.recipient_id) ORDER BY user_id FOR UPDATE;
  SELECT * INTO sw FROM public.wallets WHERE user_id=t.sender_id;
  SELECT * INTO rw FROM public.wallets WHERE user_id=t.recipient_id;
  IF sw.coins<t.sender_coins OR rw.coins<t.recipient_coins THEN RAISE EXCEPTION 'Not enough coins anymore; decline or cancel this offer'; END IF;
  sn := sw.coins::bigint-t.sender_coins+t.recipient_coins; rn := rw.coins::bigint-t.recipient_coins+t.sender_coins;
  IF sn>2147483647 OR rn>2147483647 THEN RAISE EXCEPTION 'The resulting balance is too large'; END IF;
  IF EXISTS (SELECT 1 FROM unnest(t.sender_items) x WHERE NOT EXISTS(SELECT 1 FROM public.inventory WHERE user_id=t.sender_id AND item_id=x) OR EXISTS(SELECT 1 FROM public.inventory WHERE user_id=t.recipient_id AND item_id=x)) OR EXISTS (SELECT 1 FROM unnest(t.recipient_items) x WHERE NOT EXISTS(SELECT 1 FROM public.inventory WHERE user_id=t.recipient_id AND item_id=x) OR EXISTS(SELECT 1 FROM public.inventory WHERE user_id=t.sender_id AND item_id=x)) THEN RAISE EXCEPTION 'Items changed; decline or cancel this offer'; END IF;
  DELETE FROM public.inventory WHERE (user_id=t.sender_id AND item_id=ANY(t.sender_items)) OR (user_id=t.recipient_id AND item_id=ANY(t.recipient_items));
  INSERT INTO public.inventory(user_id,item_id) SELECT t.recipient_id,x FROM unnest(t.sender_items) x UNION ALL SELECT t.sender_id,x FROM unnest(t.recipient_items) x;
  UPDATE public.wallets SET coins=sn, name_fx=CASE WHEN name_fx=ANY(t.sender_items) THEN NULL ELSE name_fx END,frame_fx=CASE WHEN frame_fx=ANY(t.sender_items) THEN NULL ELSE frame_fx END,cursor_fx=CASE WHEN cursor_fx=ANY(t.sender_items) THEN NULL ELSE cursor_fx END WHERE user_id=t.sender_id;
  UPDATE public.wallets SET coins=rn, name_fx=CASE WHEN name_fx=ANY(t.recipient_items) THEN NULL ELSE name_fx END,frame_fx=CASE WHEN frame_fx=ANY(t.recipient_items) THEN NULL ELSE frame_fx END,cursor_fx=CASE WHEN cursor_fx=ANY(t.recipient_items) THEN NULL ELSE cursor_fx END WHERE user_id=t.recipient_id;
  UPDATE public.trades SET status='accepted',resolved_at=now() WHERE id=t.id RETURNING * INTO t;
 ELSE RAISE EXCEPTION 'Only the recipient accepts or declines; only the sender cancels'; END IF;
 RETURN t;
END $$;
REVOKE ALL ON FUNCTION public.owner_set_coins(integer),public.create_trade(uuid,text[],text[],integer,integer),public.resolve_trade(uuid,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.owner_set_coins(integer),public.create_trade(uuid,text[],text[],integer,integer),public.resolve_trade(uuid,text) TO authenticated;
