-- Pin search_path on all helpers
ALTER FUNCTION public.touch_updated_at() SET search_path = public;

-- Revoke broad EXECUTE; only allow what's needed
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.touch_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
-- has_role still needs to be callable by authenticated users (used in RLS); RLS uses the definer rights, but keep authenticated grant for direct calls if any
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;