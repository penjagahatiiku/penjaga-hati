-- Baseline staging dari dump schema public tidak membawa trigger di
-- auth.users. Pasang ulang pengikatnya; idempotent dan aman di
-- produksi yang trigger-nya sudah ada.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
