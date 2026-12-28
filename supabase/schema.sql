-- HostelLoop Database Schema & Seed Data
-- Run this in Supabase SQL Editor (PostgreSQL).
-- All API access goes through Next.js server routes using SUPABASE_SERVICE_ROLE_KEY.

create extension if not exists pgcrypto;

-- 1. Users
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  full_name text not null,
  role text not null check (role in ('HOSTELLER', 'WARDEN', 'MAINTAINER')),
  block text,
  floor integer check (floor is null or (floor >= 0 and floor <= 20)),
  room_number text,
  department text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Complaints
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  ticket_code text not null unique,
  reporter_id uuid not null references public.users(id) on delete restrict,
  title text not null check (char_length(title) between 3 and 140),
  description text not null check (char_length(description) between 5 and 2000),
  category text not null check (category in ('Plumbing', 'Electrical', 'Carpentry', 'Cleaning', 'Internet', 'Other')),
  block text not null,
  floor integer not null check (floor >= 0 and floor <= 20),
  room_number text not null,
  status text not null default 'SUBMITTED' check (
    status in (
      'SUBMITTED',
      'ACKNOWLEDGED',
      'ASSIGNED',
      'IN_PROGRESS',
      'AWAITING_VERIFICATION',
      'CLOSED',
      'REOPENED',
      'REJECTED'
    )
  ),
  priority text not null default 'MEDIUM' check (priority in ('LOW', 'MEDIUM', 'HIGH')),
  photo_url text,
  affected_count integer not null default 1 check (affected_count >= 1),
  is_escalated boolean not null default false,
  escalation_reason text,
  rejection_reason text,
  reopen_reason text,
  resolution_remarks text,
  force_close_reason text,
  current_assignee_id uuid references public.users(id) on delete set null,
  due_at timestamptz,
  version integer not null default 1 check (version >= 1),
  is_sensitive boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);

-- 3. Complaint Supporters ("I have this issue too")
create table if not exists public.complaint_supporters (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (complaint_id, user_id)
);

-- 4. Assignments
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  maintainer_id uuid not null references public.users(id) on delete restrict,
  assigned_by uuid not null references public.users(id) on delete restrict,
  due_at timestamptz,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. Task Updates (maintainer progress & completion remarks)
create table if not exists public.task_updates (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  author_id uuid not null references public.users(id) on delete restrict,
  status_after text not null check (
    status_after in (
      'SUBMITTED',
      'ACKNOWLEDGED',
      'ASSIGNED',
      'IN_PROGRESS',
      'AWAITING_VERIFICATION',
      'CLOSED',
      'REOPENED',
      'REJECTED'
    )
  ),
  remarks text not null check (char_length(remarks) between 1 and 1500),
  photo_url text,
  created_at timestamptz not null default now()
);

-- 6. Complaint Activity (audit trail)
create table if not exists public.complaint_activity (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  actor_id uuid references public.users(id) on delete set null,
  actor_role text not null check (actor_role in ('HOSTELLER', 'WARDEN', 'MAINTAINER', 'SYSTEM')),
  action text not null,
  from_status text check (
    from_status is null or from_status in (
      'SUBMITTED',
      'ACKNOWLEDGED',
      'ASSIGNED',
      'IN_PROGRESS',
      'AWAITING_VERIFICATION',
      'CLOSED',
      'REOPENED',
      'REJECTED'
    )
  ),
  to_status text check (
    to_status is null or to_status in (
      'SUBMITTED',
      'ACKNOWLEDGED',
      'ASSIGNED',
      'IN_PROGRESS',
      'AWAITING_VERIFICATION',
      'CLOSED',
      'REOPENED',
      'REJECTED'
    )
  ),
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 7. Announcements
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 160),
  body text not null check (char_length(body) between 5 and 3000),
  audience text not null default 'ALL' check (audience in ('ALL', 'HOSTELLER', 'MAINTAINER', 'WARDEN')),
  category text not null default 'General',
  is_pinned boolean not null default false,
  created_by uuid not null references public.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

-- Indexes for fast queries & duplicate detection
create index if not exists idx_users_role on public.users (role);
create index if not exists idx_complaints_reporter_status on public.complaints (reporter_id, status);
create index if not exists idx_complaints_assignee_status on public.complaints (current_assignee_id, status);
create index if not exists idx_complaints_status_created on public.complaints (status, created_at desc);
create index if not exists idx_complaints_duplicate_lookup on public.complaints (category, block, floor, status);
create index if not exists idx_assignments_complaint on public.assignments (complaint_id, created_at desc);
create index if not exists idx_assignments_maintainer on public.assignments (maintainer_id, is_active);
create index if not exists idx_task_updates_complaint on public.task_updates (complaint_id, created_at desc);
create index if not exists idx_complaint_activity_complaint on public.complaint_activity (complaint_id, created_at asc);
create index if not exists idx_announcements_created on public.announcements (is_pinned desc, created_at desc);

-- Auto-update updated_at trigger on complaints
create or replace function public.set_complaints_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_complaints_updated_at on public.complaints;
create trigger trg_complaints_updated_at
  before update on public.complaints
  for each row
  execute function public.set_complaints_updated_at();

-- Atomic helper for incrementing affected_count safely
create or replace function public.increment_complaint_affected_count(p_complaint_id uuid)
returns integer
language sql
as $$
  update public.complaints
  set affected_count = affected_count + 1
  where id = p_complaint_id
  returning affected_count;
$$;

-- Enable Row Level Security (service role key used server-side bypasses RLS)
alter table public.users enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_supporters enable row level security;
alter table public.assignments enable row level security;
alter table public.task_updates enable row level security;
alter table public.complaint_activity enable row level security;
alter table public.announcements enable row level security;

-- Create public storage bucket for complaint photos if Storage schema exists
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'complaint-photos',
  'complaint-photos',
  true,
  3145728,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- ============================================================================
-- Seed Data (Fictional Demo Accounts & Records — Safe to Re-Run)
-- ============================================================================

insert into public.users (id, email, full_name, role, block, floor, room_number, department)
values
  ('11111111-1111-4111-8111-111111111101', 'student@hostelloop.demo', 'Aarav Sharma', 'HOSTELLER', 'A', 3, 'A-304', null),
  ('11111111-1111-4111-8111-111111111102', 'student2@hostelloop.demo', 'Riya Nair', 'HOSTELLER', 'A', 3, 'A-308', null),
  ('11111111-1111-4111-8111-111111111103', 'warden@hostelloop.demo', 'Dr. Suresh Rao', 'WARDEN', 'Admin', 1, 'W-101', null),
  ('11111111-1111-4111-8111-111111111104', 'plumber@hostelloop.demo', 'Ramesh Kumar', 'MAINTAINER', null, null, null, 'Plumbing'),
  ('11111111-1111-4111-8111-111111111105', 'electrician@hostelloop.demo', 'Kiran Verma', 'MAINTAINER', null, null, null, 'Electrical')
on conflict (email) do nothing;

-- 3 Announcements
insert into public.announcements (id, title, body, audience, category, is_pinned, created_by, created_at)
values
  (
    '22222222-2222-4222-8222-222222222201',
    'Scheduled Water Tank Cleaning — Block A & B',
    'Water supply in Blocks A and B will be paused this Sunday from 9:00 AM to 12:30 PM for overhead tank sanitization. Please store water in advance.',
    'ALL',
    'Water & Plumbing',
    true,
    '11111111-1111-4111-8111-111111111103',
    now() - interval '2 days'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    'Night Maintenance Window for Corridor Lighting',
    'Electrical staff will inspect LED corridor fixtures on Floors 1–4 across Block A between 6:00 PM and 8:00 PM on Thursday. Minor flickering may occur during testing.',
    'HOSTELLER',
    'Electrical',
    false,
    '11111111-1111-4111-8111-111111111103',
    now() - interval '1 day'
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    'Updated SLA & Completion Remark Policy',
    'All assigned tickets marked Awaiting Verification must include a clear resolution remark summarizing the root cause and fix performed.',
    'MAINTAINER',
    'Operations',
    false,
    '11111111-1111-4111-8111-111111111103',
    now() - interval '12 hours'
  )
on conflict (id) do nothing;

-- 6 Sample Complaints across statuses
insert into public.complaints (
  id,
  ticket_code,
  reporter_id,
  title,
  description,
  category,
  block,
  floor,
  room_number,
  status,
  priority,
  affected_count,
  is_escalated,
  resolution_remarks,
  current_assignee_id,
  due_at,
  version,
  created_at,
  updated_at,
  closed_at
)
values
  (
    '33333333-3333-4333-8333-333333333301',
    'HST-1001',
    '11111111-1111-4111-8111-111111111101',
    'Leaking washbasin pipe on Floor 3 corridor',
    'Water is steadily dripping from the pipe joint beneath the common washbasin near room A-304, making the corridor floor slippery.',
    'Plumbing',
    'A',
    3,
    'A-304',
    'SUBMITTED',
    'HIGH',
    2,
    false,
    null,
    null,
    null,
    1,
    now() - interval '5 hours',
    now() - interval '5 hours',
    null
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    'HST-1002',
    '11111111-1111-4111-8111-111111111102',
    'Study lamp wall socket sparking in A-308',
    'The three-pin socket near the desk produces a brief spark and loses power when plugging in a laptop charger. Currently switched off at the panel.',
    'Electrical',
    'A',
    3,
    'A-308',
    'ACKNOWLEDGED',
    'HIGH',
    1,
    true,
    null,
    null,
    now() + interval '1 day',
    2,
    now() - interval '1 day',
    now() - interval '18 hours',
    null
  ),
  (
    '33333333-3333-4333-8333-333333333303',
    'HST-1003',
    '11111111-1111-4111-8111-111111111101',
    'Low water pressure in Block B Floor 2 showers',
    'Showers in the east wing barely trickle during morning peak hours between 7:00 AM and 8:30 AM.',
    'Plumbing',
    'B',
    2,
    'B-205',
    'ASSIGNED',
    'MEDIUM',
    1,
    false,
    null,
    '11111111-1111-4111-8111-111111111104',
    now() + interval '2 days',
    3,
    now() - interval '2 days',
    now() - interval '1 day',
    null
  ),
  (
    '33333333-3333-4333-8333-333333333304',
    'HST-1004',
    '11111111-1111-4111-8111-111111111102',
    'Flickering ceiling tube light in A-102',
    'The primary tube light flickers continuously and buzzes loudly whenever turned on, making it hard to study at night.',
    'Electrical',
    'A',
    1,
    'A-102',
    'IN_PROGRESS',
    'LOW',
    1,
    false,
    null,
    '11111111-1111-4111-8111-111111111105',
    now() + interval '3 days',
    4,
    now() - interval '3 days',
    now() - interval '6 hours',
    null
  ),
  (
    '33333333-3333-4333-8333-333333333305',
    'HST-1005',
    '11111111-1111-4111-8111-111111111101',
    'Blocked shower drain near A-304 wing',
    'Water pools up to ankle level after 3 minutes of showering due to a partially clogged floor trap.',
    'Plumbing',
    'A',
    3,
    'A-304',
    'AWAITING_VERIFICATION',
    'MEDIUM',
    1,
    false,
    'Cleared hair and scale buildup from the floor trap, flushed with hot water, and verified smooth drainage for 5 minutes.',
    '11111111-1111-4111-8111-111111111104',
    now() + interval '12 hours',
    5,
    now() - interval '4 days',
    now() - interval '3 hours',
    null
  ),
  (
    '33333333-3333-4333-8333-333333333306',
    'HST-1006',
    '11111111-1111-4111-8111-111111111102',
    'Corridor exhaust fan not spinning on Block C Floor 4',
    'The exhaust fan outside C-410 stopped working after last weekend power cut.',
    'Electrical',
    'C',
    4,
    'C-410',
    'CLOSED',
    'LOW',
    1,
    false,
    'Replaced blown thermal capacitor inside the exhaust fan unit and confirmed normal RPM.',
    '11111111-1111-4111-8111-111111111105',
    now() - interval '2 days',
    6,
    now() - interval '6 days',
    now() - interval '1 day',
    now() - interval '1 day'
  )
on conflict (ticket_code) do nothing;

-- Supporters (Riya also supports HST-1001, matching affected_count = 2)
insert into public.complaint_supporters (id, complaint_id, user_id, created_at)
values
  ('44444444-4444-4444-8444-444444444401', '33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111102', now() - interval '3 hours')
on conflict (complaint_id, user_id) do nothing;

-- Assignments
insert into public.assignments (id, complaint_id, maintainer_id, assigned_by, due_at, notes, is_active, created_at)
values
  (
    '55555555-5555-4555-8555-555555555501',
    '33333333-3333-4333-8333-333333333303',
    '11111111-1111-4111-8111-111111111104',
    '11111111-1111-4111-8111-111111111103',
    now() + interval '2 days',
    'Check east wing gate valve and overhead feeder line pressure.',
    true,
    now() - interval '1 day'
  ),
  (
    '55555555-5555-4555-8555-555555555502',
    '33333333-3333-4333-8333-333333333304',
    '11111111-1111-4111-8111-111111111105',
    '11111111-1111-4111-8111-111111111103',
    now() + interval '3 days',
    'Inspect ballast/driver and replace fixture if required.',
    true,
    now() - interval '2 days'
  ),
  (
    '55555555-5555-4555-8555-555555555503',
    '33333333-3333-4333-8333-333333333305',
    '11111111-1111-4111-8111-111111111104',
    '11111111-1111-4111-8111-111111111103',
    now() + interval '12 hours',
    'Clear blocked floor trap and verify water flow.',
    true,
    now() - interval '3 days'
  ),
  (
    '55555555-5555-4555-8555-555555555504',
    '33333333-3333-4333-8333-333333333306',
    '11111111-1111-4111-8111-111111111105',
    '11111111-1111-4111-8111-111111111103',
    now() - interval '2 days',
    'Check exhaust fan wiring and capacitor.',
    true,
    now() - interval '5 days'
  )
on conflict (id) do nothing;

-- Task Updates
insert into public.task_updates (id, complaint_id, author_id, status_after, remarks, created_at)
values
  (
    '66666666-6666-4666-8666-666666666601',
    '33333333-3333-4333-8333-333333333304',
    '11111111-1111-4111-8111-111111111105',
    'IN_PROGRESS',
    'Inspected the tube light driver. Faulty starter identified; collecting a replacement LED batten from stores.',
    now() - interval '6 hours'
  ),
  (
    '66666666-6666-4666-8666-666666666602',
    '33333333-3333-4333-8333-333333333305',
    '11111111-1111-4111-8111-111111111104',
    'IN_PROGRESS',
    'Opened the drain grate and removed debris blocking the trap elbow.',
    now() - interval '1 day'
  ),
  (
    '66666666-6666-4666-8666-666666666603',
    '33333333-3333-4333-8333-333333333305',
    '11111111-1111-4111-8111-111111111104',
    'AWAITING_VERIFICATION',
    'Cleared hair and scale buildup from the floor trap, flushed with hot water, and verified smooth drainage for 5 minutes.',
    now() - interval '3 hours'
  ),
  (
    '66666666-6666-4666-8666-666666666604',
    '33333333-3333-4333-8333-333333333306',
    '11111111-1111-4111-8111-111111111105',
    'AWAITING_VERIFICATION',
    'Replaced blown thermal capacitor inside the exhaust fan unit and confirmed normal RPM.',
    now() - interval '2 days'
  )
on conflict (id) do nothing;

-- Complaint Activity Log
insert into public.complaint_activity (id, complaint_id, actor_id, actor_role, action, from_status, to_status, message, created_at)
values
  ('77777777-7777-4777-8777-777777777701', '33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111101', 'HOSTELLER', 'CREATED', null, 'SUBMITTED', 'Complaint HST-1001 submitted.', now() - interval '5 hours'),
  ('77777777-7777-4777-8777-777777777702', '33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111102', 'HOSTELLER', 'SUPPORTED', 'SUBMITTED', 'SUBMITTED', 'Another resident reported having this issue too (affected count: 2).', now() - interval '3 hours'),
  ('77777777-7777-4777-8777-777777777703', '33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111102', 'HOSTELLER', 'CREATED', null, 'SUBMITTED', 'Complaint HST-1002 submitted.', now() - interval '1 day'),
  ('77777777-7777-4777-8777-777777777704', '33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111103', 'WARDEN', 'ACKNOWLEDGED', 'SUBMITTED', 'ACKNOWLEDGED', 'Acknowledged by Warden and marked HIGH priority.', now() - interval '20 hours'),
  ('77777777-7777-4777-8777-777777777705', '33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111103', 'WARDEN', 'ESCALATED', 'ACKNOWLEDGED', 'ACKNOWLEDGED', 'Escalated due to electrical safety hazard near study desk.', now() - interval '18 hours'),
  ('77777777-7777-4777-8777-777777777706', '33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111101', 'HOSTELLER', 'CREATED', null, 'SUBMITTED', 'Complaint HST-1003 submitted.', now() - interval '2 days'),
  ('77777777-7777-4777-8777-777777777707', '33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111103', 'WARDEN', 'ACKNOWLEDGED', 'SUBMITTED', 'ACKNOWLEDGED', 'Acknowledged by Warden.', now() - interval '36 hours'),
  ('77777777-7777-4777-8777-777777777708', '33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111103', 'WARDEN', 'ASSIGNED', 'ACKNOWLEDGED', 'ASSIGNED', 'Assigned to Ramesh Kumar (Plumbing).', now() - interval '1 day'),
  ('77777777-7777-4777-8777-777777777709', '33333333-3333-4333-8333-333333333304', '11111111-1111-4111-8111-111111111102', 'HOSTELLER', 'CREATED', null, 'SUBMITTED', 'Complaint HST-1004 submitted.', now() - interval '3 days'),
  ('77777777-7777-4777-8777-777777777710', '33333333-3333-4333-8333-333333333304', '11111111-1111-4111-8111-111111111103', 'WARDEN', 'ASSIGNED', 'SUBMITTED', 'ASSIGNED', 'Assigned to Kiran Verma (Electrical).', now() - interval '2 days'),
  ('77777777-7777-4777-8777-777777777711', '33333333-3333-4333-8333-333333333304', '11111111-1111-4111-8111-111111111105', 'MAINTAINER', 'STATUS_CHANGED', 'ASSIGNED', 'IN_PROGRESS', 'Inspected the tube light driver. Faulty starter identified; collecting a replacement LED batten from stores.', now() - interval '6 hours'),
  ('77777777-7777-4777-8777-777777777712', '33333333-3333-4333-8333-333333333305', '11111111-1111-4111-8111-111111111101', 'HOSTELLER', 'CREATED', null, 'SUBMITTED', 'Complaint HST-1005 submitted.', now() - interval '4 days'),
  ('77777777-7777-4777-8777-777777777713', '33333333-3333-4333-8333-333333333305', '11111111-1111-4111-8111-111111111103', 'WARDEN', 'ASSIGNED', 'SUBMITTED', 'ASSIGNED', 'Assigned to Ramesh Kumar (Plumbing).', now() - interval '3 days'),
  ('77777777-7777-4777-8777-777777777714', '33333333-3333-4333-8333-333333333305', '11111111-1111-4111-8111-111111111104', 'MAINTAINER', 'STATUS_CHANGED', 'ASSIGNED', 'IN_PROGRESS', 'Opened the drain grate and removed debris blocking the trap elbow.', now() - interval '1 day'),
  ('77777777-7777-4777-8777-777777777715', '33333333-3333-4333-8333-333333333305', '11111111-1111-4111-8111-111111111104', 'MAINTAINER', 'STATUS_CHANGED', 'IN_PROGRESS', 'AWAITING_VERIFICATION', 'Cleared hair and scale buildup from the floor trap, flushed with hot water, and verified smooth drainage for 5 minutes.', now() - interval '3 hours'),
  ('77777777-7777-4777-8777-777777777716', '33333333-3333-4333-8333-333333333306', '11111111-1111-4111-8111-111111111102', 'HOSTELLER', 'CREATED', null, 'SUBMITTED', 'Complaint HST-1006 submitted.', now() - interval '6 days'),
  ('77777777-7777-4777-8777-777777777717', '33333333-3333-4333-8333-333333333306', '11111111-1111-4111-8111-111111111103', 'WARDEN', 'ASSIGNED', 'SUBMITTED', 'ASSIGNED', 'Assigned to Kiran Verma (Electrical).', now() - interval '5 days'),
  ('77777777-7777-4777-8777-777777777718', '33333333-3333-4333-8333-333333333306', '11111111-1111-4111-8111-111111111105', 'MAINTAINER', 'STATUS_CHANGED', 'ASSIGNED', 'AWAITING_VERIFICATION', 'Replaced blown thermal capacitor inside the exhaust fan unit and confirmed normal RPM.', now() - interval '2 days'),
  ('77777777-7777-4777-8777-777777777719', '33333333-3333-4333-8333-333333333306', '11111111-1111-4111-8111-111111111102', 'HOSTELLER', 'VERIFIED_CLOSED', 'AWAITING_VERIFICATION', 'CLOSED', 'Verified fixed by reporting hosteller.', now() - interval '1 day')
on conflict (id) do nothing;
