-- Fit form v3: where the rent number came from (and when it was last rented),
-- and when an occupied home needs its next tenant.
alter table public.discovery_calls
  add column if not exists rent_last_rented text,
  add column if not exists tenant_needed_by text;
