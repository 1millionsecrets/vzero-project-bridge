CREATE TABLE public.capsules (
  id serial PRIMARY KEY,
  tier text NOT NULL,
  category text NOT NULL,
  teaser text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  tiktok_url text,
  instagram_url text
);
GRANT ALL ON public.capsules TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.capsules_id_seq TO service_role;
ALTER TABLE public.capsules ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.capsule_reactions (
  capsule_id integer NOT NULL REFERENCES public.capsules(id) ON DELETE CASCADE,
  reaction text NOT NULL,
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (capsule_id, reaction)
);
GRANT ALL ON public.capsule_reactions TO service_role;
ALTER TABLE public.capsule_reactions ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.add_capsule_reaction(_capsule_id integer, _reaction text)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  INSERT INTO public.capsule_reactions (capsule_id, reaction, count) VALUES (_capsule_id, _reaction, 1)
  ON CONFLICT (capsule_id, reaction) DO UPDATE SET count = capsule_reactions.count + 1;
$$;
REVOKE EXECUTE ON FUNCTION public.add_capsule_reaction(integer, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_capsule_reaction(integer, text) TO service_role;