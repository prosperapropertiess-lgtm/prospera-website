-- Fit form v2: skip what the web form already has (type, beds, baths) and ask
-- what decides fit: standout features, honest drawbacks, and how the owner works.
alter table public.discovery_calls
  add column if not exists laundry text,
  add column if not exists air_conditioning text,
  add column if not exists parking_spots text,
  add column if not exists highlights text[],
  add column if not exists highlights_note text,
  add column if not exists concerns text[],
  add column if not exists concerns_note text,
  add column if not exists update_frequency text,
  add column if not exists reply_speed text,
  add column if not exists repair_approval text,
  add column if not exists prep_willingness text,
  add column if not exists rented_before text,
  add column if not exists past_manager_note text;
