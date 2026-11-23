ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS display_name text, ADD COLUMN IF NOT EXISTS bio text, ADD COLUMN IF NOT EXISTS avatar_url text, ADD COLUMN IF NOT EXISTS banner_url text;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_display_name_len CHECK (display_name IS NULL OR char_length(display_name) <= 32);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_bio_len CHECK (bio IS NULL OR char_length(bio) <= 190);
CREATE POLICY "profile media own insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'profile-media' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "profile media own update" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'profile-media' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "profile media own delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'profile-media' AND (storage.foldername(name))[1] = auth.uid()::text);