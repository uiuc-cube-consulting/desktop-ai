-- LOCAL DEV ONLY. Fake people, fake clients. Never run this against the real project.
-- Every seeded user's password is: password123   (sign in with "Dev email login" in the app)
--
-- People (all @cube.test):
--   exec           exec (global)
--   pm.acme        PM, Acme Retail Expansion (current)
--   sc.acme        SC, Acme
--   c1.acme        consultant, Acme
--   c2.acme        consultant, Acme
--   pm.bright      PM, Brightside Health App (current)
--   sc.bright      SC, Brightside
--   c1.bright      consultant, Brightside; consultant on Corner Cafe (past)
--   c2.bright      consultant, Brightside
--   pm.past        PM on Corner Cafe Pricing (past semester only) -> NOT a lead now

insert into public.allowed_emails (email, grant_exec, note) values
  ('exec@cube.test', true, 'seed'),
  ('pm.acme@cube.test', false, 'seed'),
  ('sc.acme@cube.test', false, 'seed'),
  ('c1.acme@cube.test', false, 'seed'),
  ('c2.acme@cube.test', false, 'seed'),
  ('pm.bright@cube.test', false, 'seed'),
  ('sc.bright@cube.test', false, 'seed'),
  ('c1.bright@cube.test', false, 'seed'),
  ('c2.bright@cube.test', false, 'seed'),
  ('pm.past@cube.test', false, 'seed');

-- auth.users rows (the on_auth_user_created trigger creates matching profiles).
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('password123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.name), now(), now(),
  '', '', '', ''
from (values
  ('a0000000-0000-0000-0000-000000000001'::uuid, 'exec@cube.test', 'Erin Exec'),
  ('a0000000-0000-0000-0000-000000000011'::uuid, 'pm.acme@cube.test', 'Priya PM'),
  ('a0000000-0000-0000-0000-000000000012'::uuid, 'sc.acme@cube.test', 'Sam SC'),
  ('a0000000-0000-0000-0000-000000000013'::uuid, 'c1.acme@cube.test', 'Chris Consultant'),
  ('a0000000-0000-0000-0000-000000000014'::uuid, 'c2.acme@cube.test', 'Casey Consultant'),
  ('a0000000-0000-0000-0000-000000000021'::uuid, 'pm.bright@cube.test', 'Pat PM'),
  ('a0000000-0000-0000-0000-000000000022'::uuid, 'sc.bright@cube.test', 'Sky SC'),
  ('a0000000-0000-0000-0000-000000000023'::uuid, 'c1.bright@cube.test', 'Cam Consultant'),
  ('a0000000-0000-0000-0000-000000000024'::uuid, 'c2.bright@cube.test', 'Cory Consultant'),
  ('a0000000-0000-0000-0000-000000000031'::uuid, 'pm.past@cube.test', 'Parker PastPM')
) as u(id, email, name);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u where u.email like '%@cube.test';

insert into public.semesters (id, name, starts_on, ends_on, is_current) values
  ('b0000000-0000-0000-0000-000000000001', 'Spring 2026', '2026-01-12', '2026-05-15', false),
  ('b0000000-0000-0000-0000-000000000002', 'Fall 2026', '2026-08-24', '2026-12-18', true);

insert into public.projects (id, semester_id, name, client_name, description, status) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002',
   'Acme Retail Expansion', 'Acme Retail (fake)', 'Market entry strategy for a Midwest grocery chain.', 'active'),
  ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002',
   'Brightside Health App', 'Brightside Health (fake)', 'Go-to-market and pricing for a patient scheduling app.', 'active'),
  ('c0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001',
   'Corner Cafe Pricing', 'Corner Cafe (fake)', 'Menu pricing study for a campus cafe.', 'completed');

insert into public.project_members (project_id, user_id, role) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000011', 'pm'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000012', 'sc'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000013', 'consultant'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000014', 'consultant'),
  ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000021', 'pm'),
  ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000022', 'sc'),
  ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000023', 'consultant'),
  ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000024', 'consultant'),
  ('c0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000031', 'pm'),
  ('c0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000023', 'consultant');

insert into public.project_notes (id, project_id, title, body, category, created_by) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Engagement overview',
   'Acme wants to open 5 stores in Champaign-Urbana by 2028. Our job: pick neighborhoods and estimate year-1 revenue.',
   'overview', 'a0000000-0000-0000-0000-000000000011'),
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Client contacts',
   E'- Jordan Lee, VP Strategy (main contact)\n- Weekly sync: Tuesdays 4pm',
   'contacts', 'a0000000-0000-0000-0000-000000000012'),
  ('d0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000002', 'Scope',
   'In scope: pricing tiers, launch channels. Out of scope: HIPAA review, engineering.',
   'scope', 'a0000000-0000-0000-0000-000000000021'),
  ('d0000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000003', 'Final recommendation',
   'Raise drip coffee price by $0.25; bundle pastries in the morning.',
   'decisions', 'a0000000-0000-0000-0000-000000000031');

insert into public.chats (id, owner_id, project_id, title) values
  ('e0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000013', 'c0000000-0000-0000-0000-000000000001', 'Neighborhood demographics'),
  ('e0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000023', 'c0000000-0000-0000-0000-000000000002', 'Pricing tier ideas'),
  ('e0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', null, 'Org-wide: common client asks this semester');

insert into public.messages (chat_id, role, content, model) values
  ('e0000000-0000-0000-0000-000000000001', 'user', 'Which Champaign neighborhoods have the most households without a grocery store within 1 mile?', null),
  ('e0000000-0000-0000-0000-000000000001', 'assistant', 'I don''t have census data in the project yet. Add the demographics spreadsheet to the project Drive folder and ask again.', 'qwen3:8b'),
  ('e0000000-0000-0000-0000-000000000002', 'user', 'Suggest three pricing tiers for a clinic scheduling app.', null),
  ('e0000000-0000-0000-0000-000000000002', 'assistant', 'Starter (1 provider), Practice (up to 10), Network (unlimited, SSO).', 'qwen3:8b'),
  ('e0000000-0000-0000-0000-000000000003', 'user', 'Summarize what clients asked for most this semester.', null);
