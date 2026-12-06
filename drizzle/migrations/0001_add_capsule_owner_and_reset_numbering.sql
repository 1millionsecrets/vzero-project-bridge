ALTER TABLE public.capsules ADD COLUMN owner_name TEXT;

ALTER SEQUENCE public.capsules_id_seq RESTART WITH 1;