-- Run this in Supabase SQL Editor
create extension if not exists pgcrypto;

create table if not exists public.admins (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  email text unique not null,
  full_name text,
  created_at timestamptz default now()
);

create table if not exists public.dealers (
  id uuid primary key references auth.users(id) on delete cascade,
  dealer_name text not null,
  dealer_code text unique not null,
  email text unique not null,
  phone text not null,
  city text,
  status text not null default 'pending',
  created_at timestamptz default now()
);

create table if not exists public.dealer_qr_codes (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid not null references public.dealers(id) on delete cascade,
  dealer_code text not null,
  verification_url text not null,
  qr_image_url text not null,
  created_at timestamptz default now()
);

create table if not exists public.rolls (
  id uuid primary key default gen_random_uuid(),
  roll_number text unique not null,
  dealer_id uuid not null references public.dealers(id) on delete cascade,
  dealer_name text not null,
  dealer_code text,
  dealer_email text,
  product_category text not null,
  max_allowed_uses integer not null default 1,
  current_uses integer not null default 0,
  verification_status text not null default 'unused',
  last_used_at timestamptz,
  last_city text,
  last_invoice_no text,
  last_customer_name text,
  created_at timestamptz default now()
);

create table if not exists public.warranties (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid not null references public.dealers(id) on delete cascade,
  dealer_name text not null,
  customer_name text not null,
  customer_mobile text not null,
  customer_email text,
  vin_no text not null,
  manufacture_year text not null,
  car_model text not null,
  car_color text not null,
  license_plate_no text not null,
  invoice_number text not null,
  roll_number text not null,
  city text not null,
  usage_segment text not null,
  notes text,
  status text not null default 'approved',
  front_image text not null,
  rear_image text not null,
  left_image text not null,
  right_image text not null,
  license_image text not null,
  invoice_image text not null,
  install_date date not null default current_date,
  created_at timestamptz default now()
);

create table if not exists public.roll_usage_requests (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid not null references public.dealers(id) on delete cascade,
  roll_number text not null,
  current_uses integer not null,
  requested_uses integer not null,
  notes text,
  status text not null default 'pending',
  reviewed_by uuid references public.admins(id) on delete set null,
  reviewed_at timestamptz,
  approved_uses integer,
  created_at timestamptz default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_type text not null,
  user_id uuid not null,
  title text not null,
  body text not null,
  is_read boolean not null default false,
  created_at timestamptz default now()
);

create table if not exists public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid not null unique references public.dealers(id) on delete cascade,
  status text not null default 'open',
  created_at timestamptz default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  sender_type text not null,
  sender_id uuid not null,
  message_text text not null,
  created_at timestamptz default now()
);

create table if not exists public.roll_verifications (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid references public.dealers(id) on delete set null,
  dealer_name text,
  dealer_code text,
  roll_number text not null,
  customer_name text,
  customer_mobile text,
  customer_email text,
  result_status text not null,
  result_message text not null,
  verification_source text not null default 'manual',
  verified_at timestamptz default now(),
  ip_address text,
  user_agent text
);

create or replace function public.is_admin(uid uuid)
returns boolean language sql stable as $$
  select exists(select 1 from public.admins where id = uid);
$$;

create or replace function public.make_dealer_code(city text default '')
returns text language plpgsql as $$
declare
  code text;
begin
  loop
    code := 'ZAN-' || upper(left(regexp_replace(coalesce(city,'CTR'),'[^A-Za-z]','','g') || 'CTR',3)) || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
    exit when not exists(select 1 from public.dealers where dealer_code = code);
  end loop;
  return code;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_allowed_admin boolean;
  dcode text;
  verify_url text;
  qr_url text;
begin
  is_allowed_admin := lower(coalesce(new.raw_user_meta_data->>'user_type','dealer')) = 'admin';

  if is_allowed_admin then
    insert into public.admins (id, username, email, full_name)
    values (
      new.id,
      lower(coalesce(new.raw_user_meta_data->>'username', split_part(new.email,'@',1))),
      new.email,
      coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1))
    )
    on conflict (id) do nothing;
  else
    dcode := public.make_dealer_code(new.raw_user_meta_data->>'city');
    insert into public.dealers (id, dealer_name, dealer_code, email, phone, city, status)
    values (
      new.id,
      coalesce(new.raw_user_meta_data->>'dealer_name', split_part(new.email,'@',1)),
      dcode,
      new.email,
      coalesce(new.raw_user_meta_data->>'phone',''),
      new.raw_user_meta_data->>'city',
      'pending'
    )
    on conflict (id) do nothing;

    verify_url := 'https://yourdomain.com/verify.html?dealer=' || dcode;
    qr_url := 'https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=' || replace(verify_url,' ','%20');
    insert into public.dealer_qr_codes (dealer_id, dealer_code, verification_url, qr_image_url)
    values (new.id, dcode, verify_url, qr_url)
    on conflict do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.admins enable row level security;
alter table public.dealers enable row level security;
alter table public.dealer_qr_codes enable row level security;
alter table public.rolls enable row level security;
alter table public.warranties enable row level security;
alter table public.roll_usage_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.chat_threads enable row level security;
alter table public.chat_messages enable row level security;
alter table public.roll_verifications enable row level security;

create policy "admins read self or admins" on public.admins
for select to authenticated using (id = auth.uid() or public.is_admin(auth.uid()));

create policy "admins manage all" on public.admins
for all to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create policy "dealers self or admins read" on public.dealers
for select to authenticated using (id = auth.uid() or public.is_admin(auth.uid()));

create policy "dealers update by admins" on public.dealers
for update to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create policy "qr self or admins read" on public.dealer_qr_codes
for select to authenticated using (
  dealer_id = auth.uid() or public.is_admin(auth.uid())
);

create policy "rolls dealer/admin read" on public.rolls
for select to authenticated using (
  dealer_id = auth.uid() or public.is_admin(auth.uid())
);

create policy "rolls admin all" on public.rolls
for all to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create policy "warranties dealer/admin read" on public.warranties
for select to authenticated using (
  dealer_id = auth.uid() or public.is_admin(auth.uid())
);

create policy "warranties dealer insert" on public.warranties
for insert to authenticated with check (dealer_id = auth.uid());

create policy "warranties dealer/admin update" on public.warranties
for update to authenticated using (
  dealer_id = auth.uid() or public.is_admin(auth.uid())
) with check (
  dealer_id = auth.uid() or public.is_admin(auth.uid())
);

create policy "requests dealer/admin read" on public.roll_usage_requests
for select to authenticated using (
  dealer_id = auth.uid() or public.is_admin(auth.uid())
);

create policy "requests dealer insert" on public.roll_usage_requests
for insert to authenticated with check (dealer_id = auth.uid());

create policy "requests admin update" on public.roll_usage_requests
for update to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create policy "notifications owner/admin read" on public.notifications
for select to authenticated using (
  public.is_admin(auth.uid()) or user_id = auth.uid()
);

create policy "notifications admin insert" on public.notifications
for insert to authenticated with check (public.is_admin(auth.uid()));

create policy "chat threads dealer/admin read" on public.chat_threads
for select to authenticated using (
  dealer_id = auth.uid() or public.is_admin(auth.uid())
);

create policy "chat threads dealer/admin insert" on public.chat_threads
for insert to authenticated with check (
  dealer_id = auth.uid() or public.is_admin(auth.uid())
);

create policy "chat messages dealer/admin read" on public.chat_messages
for select to authenticated using (
  exists(select 1 from public.chat_threads t where t.id = thread_id and (t.dealer_id = auth.uid() or public.is_admin(auth.uid())))
);

create policy "chat messages dealer/admin insert" on public.chat_messages
for insert to authenticated with check (
  exists(select 1 from public.chat_threads t where t.id = thread_id and (t.dealer_id = auth.uid() or public.is_admin(auth.uid())))
);

create policy "verifications public insert" on public.roll_verifications
for insert to anon with check (true);

create policy "verifications public select none" on public.roll_verifications
for select to anon using (false);

create policy "verifications dealer/admin read" on public.roll_verifications
for select to authenticated using (
  public.is_admin(auth.uid()) or dealer_id = auth.uid()
);

insert into storage.buckets (id, name, public) values ('warranty-files', 'warranty-files', true)
on conflict (id) do nothing;

create policy "storage insert auth" on storage.objects
for insert to authenticated with check (bucket_id = 'warranty-files');

create policy "storage public select" on storage.objects
for select to public using (bucket_id = 'warranty-files');


create table if not exists public.password_reset_requests (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid not null references public.dealers(id) on delete cascade,
  email text not null,
  phone text not null,
  status text not null default 'pending',
  approval_token text,
  approved_at timestamptz,
  created_at timestamptz default now()
);

alter table public.password_reset_requests enable row level security;
create policy "password reset admin read" on public.password_reset_requests
for select to authenticated using (public.is_admin(auth.uid()));
create policy "password reset admin update" on public.password_reset_requests
for update to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
create policy "password reset anon insert" on public.password_reset_requests
for insert to anon with check (true);
