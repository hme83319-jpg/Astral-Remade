CREATE TABLE public.wallets (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  coins int NOT NULL DEFAULT 100,
  streak int NOT NULL DEFAULT 0,
  last_claim date,
  name_fx text, frame_fx text, cursor_fx text
);
CREATE TABLE public.inventory (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  item_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item_id)
);
GRANT SELECT ON public.wallets, public.inventory TO authenticated;
GRANT ALL ON public.wallets, public.inventory TO service_role;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read wallets" ON public.wallets FOR SELECT TO authenticated USING (public.is_member(auth.uid()));
CREATE POLICY "members read inventory" ON public.inventory FOR SELECT TO authenticated USING (public.is_member(auth.uid()));

CREATE OR REPLACE FUNCTION public.shop_price(_item text) RETURNS int LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE _item
    WHEN 'name_glow_cyan' THEN 200 WHEN 'name_glow_gold' THEN 250 WHEN 'name_sunset' THEN 300 WHEN 'name_aurora' THEN 400 WHEN 'name_rainbow' THEN 500
    WHEN 'frame_silver' THEN 200 WHEN 'frame_gold' THEN 350 WHEN 'frame_neon' THEN 450 WHEN 'frame_fire' THEN 500
    WHEN 'cursor_star' THEN 200 WHEN 'cursor_heart' THEN 250 WHEN 'cursor_sword' THEN 300 WHEN 'cursor_rocket' THEN 400
    ELSE NULL END $$;

CREATE OR REPLACE FUNCTION public.ensure_wallet() RETURNS public.wallets LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w public.wallets;
BEGIN
  IF NOT public.is_member(auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  INSERT INTO wallets (user_id) VALUES (auth.uid()) ON CONFLICT DO NOTHING;
  SELECT * INTO w FROM wallets WHERE user_id = auth.uid();
  RETURN w;
END $$;

CREATE OR REPLACE FUNCTION public.claim_daily() RETURNS public.wallets LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w public.wallets; today date := (now() AT TIME ZONE 'utc')::date;
BEGIN
  w := public.ensure_wallet();
  IF w.last_claim = today THEN RAISE EXCEPTION 'Already claimed today'; END IF;
  UPDATE wallets SET coins = coins + 50,
    streak = CASE WHEN last_claim = today - 1 THEN streak + 1 ELSE 1 END,
    last_claim = today
  WHERE user_id = auth.uid() RETURNING * INTO w;
  RETURN w;
END $$;

CREATE OR REPLACE FUNCTION public.buy_item(_item text) RETURNS public.wallets LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w public.wallets; p int := public.shop_price(_item);
BEGIN
  IF p IS NULL THEN RAISE EXCEPTION 'Unknown item'; END IF;
  w := public.ensure_wallet();
  IF EXISTS (SELECT 1 FROM inventory WHERE user_id = auth.uid() AND item_id = _item) THEN RAISE EXCEPTION 'Already owned'; END IF;
  IF w.coins < p THEN RAISE EXCEPTION 'Not enough coins'; END IF;
  UPDATE wallets SET coins = coins - p WHERE user_id = auth.uid() RETURNING * INTO w;
  INSERT INTO inventory (user_id, item_id) VALUES (auth.uid(), _item);
  RETURN w;
END $$;

CREATE OR REPLACE FUNCTION public.equip_item(_slot text, _item text) RETURNS public.wallets LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w public.wallets;
BEGIN
  w := public.ensure_wallet();
  IF _item IS NOT NULL AND (NOT EXISTS (SELECT 1 FROM inventory WHERE user_id = auth.uid() AND item_id = _item) OR split_part(_item,'_',1) <> _slot) THEN
    RAISE EXCEPTION 'You do not own that item'; END IF;
  IF _slot = 'name' THEN UPDATE wallets SET name_fx = _item WHERE user_id = auth.uid() RETURNING * INTO w;
  ELSIF _slot = 'frame' THEN UPDATE wallets SET frame_fx = _item WHERE user_id = auth.uid() RETURNING * INTO w;
  ELSIF _slot = 'cursor' THEN UPDATE wallets SET cursor_fx = _item WHERE user_id = auth.uid() RETURNING * INTO w;
  ELSE RAISE EXCEPTION 'Bad slot'; END IF;
  RETURN w;
END $$;

REVOKE ALL ON FUNCTION public.ensure_wallet(), public.claim_daily(), public.buy_item(text), public.equip_item(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_wallet(), public.claim_daily(), public.buy_item(text), public.equip_item(text,text) TO authenticated;