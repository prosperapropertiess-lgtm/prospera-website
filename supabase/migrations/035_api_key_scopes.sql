-- API keys only open what they were made for. Existing keys stay listings-only;
-- applicant files need a key with the "applications" scope.
alter table public.api_keys add column if not exists scopes text[] not null default '{listings}';
alter table public.api_key_activity add column if not exists application_id uuid;
