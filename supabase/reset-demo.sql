-- Production reset — clears preview reservation requests so every board and
-- shop starts available. Run once in Supabase → SQL Editor before launch.
--
-- This deletes request rows only. It does not touch profiles, pins, check-ins,
-- board metrics or auth users.

delete from chennai.billboard_reservations;
delete from chennai.virtual_shops;

-- Optional: reset the daily board stats if you want the dashboard to start at 0.
-- delete from chennai.board_daily_stats;
