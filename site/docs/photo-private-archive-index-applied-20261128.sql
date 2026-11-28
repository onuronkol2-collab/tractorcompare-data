-- Applied remotely by Supabase migration 20261128183011; evidence only, not an automatic migration.
CREATE TABLE public.tc_photo_archive_index (
  kind text NOT NULL CHECK (kind IN ('research_checkpoint','historic_original')),
  reference text NOT NULL CHECK ((kind='research_checkpoint' AND reference ~ '^[1-9][0-9]{0,19}$') OR (kind='historic_original' AND reference ~ '^[0-9a-f]{64}$')),
  manifest_sha256 text NOT NULL CHECK (manifest_sha256 ~ '^[0-9a-f]{64}$'),
  manifest_bytes integer NOT NULL CHECK (manifest_bytes BETWEEN 1 AND 4194304),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind,reference)
);
ALTER TABLE public.tc_photo_archive_index ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tc_photo_archive_index FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.tc_photo_archive_index TO authenticated;
CREATE POLICY tc_photo_archive_index_select ON public.tc_photo_archive_index FOR SELECT TO authenticated USING ((SELECT auth.uid())='36592346-cb20-4a25-a0d0-6618a877f4fe'::uuid AND coalesce((SELECT auth.jwt()->>'is_anonymous'),'true')='false');
CREATE POLICY tc_photo_archive_index_insert ON public.tc_photo_archive_index FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid())='36592346-cb20-4a25-a0d0-6618a877f4fe'::uuid AND coalesce((SELECT auth.jwt()->>'is_anonymous'),'true')='false');
