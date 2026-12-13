-- =====================================================================
-- The Velvet Bow · database schema
-- Postgres 15+ (written for Supabase; plain Postgres works with the
-- small auth stub noted at the bottom).
--
-- Principles
--   * Money is stored as integer paise (₹1 = 100 paise). No floats.
--   * Prices, names and slot weights are copied onto each order line,
--     so editing the catalogue never changes an old order or bill.
--   * Status changes are recorded in order_events. That table drives
--     WhatsApp/email sending and is the audit trail.
--   * Customers never read tables directly. The site's server (holding
--     the service key) does all writes; the public can read the
--     catalogue and look up one order by its secret tracking token.
--   * Payment flow (Option A): request -> owner accepts -> payment link
--     -> paid moves the order to "prepping". No money is taken before
--     acceptance, so declines and early cancellations need no refund.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
create type order_status as enum (
  'requested',   -- customer submitted, owner has not answered
  'accepted',    -- owner accepted, payment link sent, awaiting payment
  'prepping',    -- paid; owner is sourcing items
  'arranging',   -- assembling; customer may request changes
  'shipping',    -- out for delivery
  'delivered',
  'declined',    -- owner declined (no money taken)
  'expired',     -- owner did not answer in time, or customer did not pay by pay_by
  'cancelled'    -- customer cancelled
);
create type order_source    as enum ('web', 'phone', 'whatsapp');
create type event_actor     as enum ('customer', 'owner', 'system');
create type payment_purpose as enum ('order', 'change');
create type payment_status  as enum ('created', 'paid', 'failed', 'expired');
create type refund_kind     as enum ('cash', 'store_credit');
create type refund_status   as enum ('pending', 'processed', 'failed');
create type expense_kind    as enum ('cogs', 'capex', 'fees', 'other');
create type offer_kind      as enum ('percent', 'flat', 'bogo', 'free_item');
create type notify_channel  as enum ('whatsapp', 'email');
create type notify_status   as enum ('queued', 'sent', 'delivered', 'read', 'failed');
create type change_status   as enum ('requested', 'approved', 'rejected', 'paid');
create type enquiry_status  as enum ('new', 'quoted', 'won', 'lost');

-- ---------------------------------------------------------------------
-- Settings (one row) - lets the owner tune rules without a code change
-- ---------------------------------------------------------------------
create table settings (
  id                     boolean primary key default true check (id),
  min_lead_days          int  not null default 7,   -- earliest delivery date = today + this
  respond_within_hours   int  not null default 48,  -- owner must accept/decline within this
  pay_before_prep_days   int  not null default 7,   -- payment due this many days before delivery
  prepping_refund_pct    int  not null default 75 check (prepping_refund_pct between 0 and 100),
  prepping_credit_pct    int  not null default 100 check (prepping_credit_pct between 0 and 100),
  business_phone         text not null default '+919840098700',
  updated_at             timestamptz not null default now()
);
insert into settings default values;

-- ---------------------------------------------------------------------
-- Owners (staff). Linked to Supabase auth users.
-- ---------------------------------------------------------------------
create table owners (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now()
);

create or replace function is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from owners where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- Delivery areas: expand to new cities by adding pincodes
-- ---------------------------------------------------------------------
create table delivery_areas (
  pincode     char(6) primary key check (pincode ~ '^[1-9][0-9]{5}$'),
  area_name   text not null,
  city        text not null default 'Chennai',
  fee_paise   int  not null default 0 check (fee_paise >= 0),
  active      boolean not null default true
);

-- ---------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------
create table basket_sizes (
  id          smallserial primary key,
  code        text unique not null,            -- mini, small, medium, large
  name        text not null,
  price_paise int  not null check (price_paise > 0),
  capacity    int  not null check (capacity > 0), -- slots
  vessel      text not null default 'Round wicker basket', -- what goes on the shopping list
  sort        int  not null default 0,
  active      boolean not null default true
);

create table categories (
  id      smallserial primary key,
  name    text unique not null,                -- Fruit, Flowers, Sweets, Snacks, Nuts & dry fruit, Self-care
  sort    int not null default 0,
  active  boolean not null default true
);

create table items (
  id                  serial primary key,
  category_id         smallint not null references categories(id),
  name                text not null,
  slot_weight         smallint not null default 1 check (slot_weight between 1 and 5), -- pineapple, lilies = 2
  est_cost_paise      int check (est_cost_paise >= 0),   -- for margin estimates; actual spend goes in expenses
  available_from_month smallint check (available_from_month between 1 and 12), -- seasonal (e.g. mangoes)
  available_to_month   smallint check (available_to_month between 1 and 12),
  figure_kind         text not null default 'fruit',     -- the little drawing in Build your own
  figure_color        text not null default '#B57AC9' check (figure_color ~ '^#[0-9A-Fa-f]{6}$'),
  active              boolean not null default true,      -- false = hidden from customers ("remove")
  created_at          timestamptz not null default now(),
  unique (category_id, name)
);

create table presets (
  id          serial primary key,
  slug        text unique not null,
  name        text unique not null,            -- "Blush & Bloom"
  size_id     smallint not null references basket_sizes(id),
  description text,
  image_url   text,
  vessel      text,                             -- overrides the size's vessel, e.g. 'Carved pine crate'
  sort        int not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table preset_items (
  preset_id int not null references presets(id) on delete cascade,
  item_id   int not null references items(id),
  qty       smallint not null check (qty > 0),
  primary key (preset_id, item_id)
);

-- Festival offers: % off, flat off, buy-one-get-one, free add-on
create table offers (
  id            serial primary key,
  name          text not null,                 -- "Pongal 2027"
  code          text unique,                   -- null = applied automatically
  kind          offer_kind not null,
  value         int not null default 0,        -- percent (0-100) or paise, by kind
  size_id       smallint references basket_sizes(id), -- null = all sizes
  preset_id     int references presets(id),           -- null = all presets
  free_item_id  int references items(id),
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  max_uses      int,
  active        boolean not null default true,
  check (ends_at > starts_at),
  check (kind <> 'percent' or value between 1 and 100)
);

-- Dates the owner blocks (holidays, already full)
create table blocked_dates (
  day     date primary key,
  reason  text
);

-- ---------------------------------------------------------------------
-- Customers and store credit
-- ---------------------------------------------------------------------
create table customers (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  phone           text unique not null check (phone ~ '^\+[1-9][0-9]{7,14}$'), -- E.164, works for overseas buyers
  email           text,
  whatsapp_opt_in boolean not null default true,
  created_at      timestamptz not null default now()
);

-- Ledger: + when credit is issued, - when it is spent. Balance = sum.
create table store_credit_ledger (
  id           bigserial primary key,
  customer_id  uuid not null references customers(id),
  amount_paise int  not null check (amount_paise <> 0),
  reason       text not null,
  order_id     bigint,                         -- fk added after orders
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------
create sequence order_ref_seq start 1001;

create table orders (
  id                bigserial primary key,
  ref               text unique not null default ('VB-' || nextval('order_ref_seq')),
  tracking_token    uuid unique not null default gen_random_uuid(), -- secret in the customer's link
  customer_id       uuid not null references customers(id),
  size_id           smallint not null references basket_sizes(id),
  preset_id         int references presets(id),       -- null = built by customer
  vessel            text not null,                    -- snapshot: preset's vessel, else the size's
  status            order_status not null default 'requested',
  source            order_source not null default 'web',
  is_rush           boolean not null default false,   -- phone-only; skips the lead-time rule

  -- delivery
  delivery_date     date not null,
  delivery_slot     text,                             -- "morning", "10-12"
  recipient_name    text not null,
  recipient_phone   text check (recipient_phone ~ '^\+[1-9][0-9]{7,14}$'),
  address_line      text not null,
  pincode           char(6) not null references delivery_areas(pincode),

  -- personal touches
  card_message      text check (char_length(card_message) <= 500),
  customer_note     text check (char_length(customer_note) <= 1000),
  call_requested    boolean not null default false,
  owner_note        text,                             -- private

  -- money (paise), snapshotted when the request is made
  size_price_paise  int not null check (size_price_paise >= 0),
  delivery_fee_paise int not null default 0 check (delivery_fee_paise >= 0),
  discount_paise    int not null default 0 check (discount_paise >= 0),
  credit_used_paise int not null default 0 check (credit_used_paise >= 0),
  total_paise       int generated always as
                      (size_price_paise + delivery_fee_paise - discount_paise - credit_used_paise) stored,
  offer_id          int references offers(id),

  -- timing
  respond_by        timestamptz not null default now() + interval '48 hours',
  pay_by            date,                             -- set on accept
  accepted_at       timestamptz,
  paid_at           timestamptz,
  delivered_at      timestamptz,
  closed_at         timestamptz,                      -- declined/expired/cancelled
  close_reason      text,
  cancelled_from    order_status,                     -- stage the customer cancelled in

  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint total_not_negative check (total_paise >= 0),
  -- 7-day lead time; matches settings.min_lead_days (rush orders are phone-only)
  constraint lead_time check (is_rush or delivery_date >= (created_at at time zone 'Asia/Kolkata')::date + 7)
);
create index orders_status_idx        on orders (status);
create index orders_delivery_date_idx on orders (delivery_date);
create index orders_customer_idx      on orders (customer_id);
create index orders_created_idx       on orders (created_at);

alter table store_credit_ledger
  add constraint store_credit_order_fk foreign key (order_id) references orders(id);

-- What goes in the basket (copied from the preset, or chosen by the customer)
create table order_items (
  order_id     bigint   not null references orders(id) on delete cascade,
  item_id      int      not null references items(id),
  item_name    text     not null,   -- snapshot
  slot_weight  smallint not null,   -- snapshot
  qty          smallint not null check (qty > 0),
  primary key (order_id, item_id)
);

-- Basket capacity check: total slots may not exceed the size's capacity
create or replace function check_basket_capacity() returns trigger
language plpgsql as $$
declare used int; cap int; oid bigint := coalesce(new.order_id, old.order_id);
begin
  select coalesce(sum(qty * slot_weight), 0) into used from order_items where order_id = oid;
  select s.capacity into cap from orders o join basket_sizes s on s.id = o.size_id where o.id = oid;
  if used > cap then
    raise exception 'Basket over capacity: % of % slots', used, cap;
  end if;
  return null;
end $$;
create constraint trigger order_items_capacity
  after insert or update on order_items
  deferrable initially deferred
  for each row execute function check_basket_capacity();

-- Change requests during "arranging"
create table order_changes (
  id               bigserial primary key,
  order_id         bigint not null references orders(id) on delete cascade,
  request_text     text not null,
  status           change_status not null default 'requested',
  extra_paise      int not null default 0 check (extra_paise >= 0), -- charged via a new payment link
  created_at       timestamptz not null default now(),
  resolved_at      timestamptz
);

-- ---------------------------------------------------------------------
-- Status history + allowed transitions
-- ---------------------------------------------------------------------
create table order_events (
  id           bigserial primary key,
  order_id     bigint not null references orders(id) on delete cascade,
  from_status  order_status,
  to_status    order_status not null,
  actor        event_actor not null,
  note         text,
  created_at   timestamptz not null default now()
);
create index order_events_order_idx on order_events (order_id, created_at);

create or replace function guard_order_status() returns trigger
language plpgsql as $$
declare ok boolean;
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    ok := case old.status
      when 'requested' then new.status in ('accepted', 'declined', 'expired', 'cancelled')
      when 'accepted'  then new.status in ('prepping', 'expired', 'cancelled')
      when 'prepping'  then new.status in ('arranging', 'cancelled')
      when 'arranging' then new.status in ('shipping')
      when 'shipping'  then new.status in ('delivered')
      else false
    end;
    if not ok then
      raise exception 'Order % cannot move from % to %', old.ref, old.status, new.status;
    end if;
    -- money must be in before prepping
    if new.status = 'prepping' and new.paid_at is null then
      raise exception 'Order % is not paid yet', old.ref;
    end if;
    if new.status in ('declined', 'expired', 'cancelled') then
      new.closed_at := coalesce(new.closed_at, now());
      if new.status = 'cancelled' then new.cancelled_from := old.status; end if;
    end if;
    if new.status = 'delivered' then new.delivered_at := coalesce(new.delivered_at, now()); end if;
    if new.status = 'accepted' then new.accepted_at := coalesce(new.accepted_at, now()); end if;

    insert into order_events (order_id, from_status, to_status, actor, note)
    values (new.id, old.status, new.status,
            coalesce(nullif(current_setting('app.actor', true), '')::event_actor, 'system'),
            nullif(current_setting('app.note', true), ''));
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger orders_status_guard before update on orders
  for each row execute function guard_order_status();

create or replace function log_new_order() returns trigger
language plpgsql as $$
begin
  insert into order_events (order_id, from_status, to_status, actor)
  values (new.id, null, new.status, case when new.source = 'web' then 'customer'::event_actor else 'owner'::event_actor end);
  return null;
end $$;
create trigger orders_log_insert after insert on orders
  for each row execute function log_new_order();

-- ---------------------------------------------------------------------
-- Payments, refunds, webhook idempotency
-- ---------------------------------------------------------------------
create table payments (
  id                  bigserial primary key,
  order_id            bigint not null references orders(id),
  change_id           bigint references order_changes(id),
  purpose             payment_purpose not null default 'order',
  provider            text not null default 'razorpay',
  provider_link_id    text unique,      -- payment link / Razorpay order id
  provider_payment_id text unique,      -- set when paid (from the verified webhook)
  amount_paise        int not null check (amount_paise > 0),
  status              payment_status not null default 'created',
  expires_at          timestamptz,
  paid_at             timestamptz,
  created_at          timestamptz not null default now()
);
create index payments_order_idx on payments (order_id);

create table refunds (
  id                 bigserial primary key,
  order_id           bigint not null references orders(id),
  payment_id         bigint references payments(id),   -- null for store credit
  kind               refund_kind not null,
  pct                int not null check (pct between 0 and 100),
  amount_paise       int not null check (amount_paise > 0),
  provider_refund_id text unique,
  status             refund_status not null default 'pending',
  created_at         timestamptz not null default now(),
  check (kind = 'store_credit' or payment_id is not null)
);

-- Every incoming Razorpay / WhatsApp webhook, stored once (replays are ignored)
create table webhook_events (
  id           bigserial primary key,
  provider     text not null,
  event_id     text not null,
  event_type   text not null,
  payload      jsonb not null,
  processed_at timestamptz,
  received_at  timestamptz not null default now(),
  unique (provider, event_id)
);

-- ---------------------------------------------------------------------
-- Notifications (WhatsApp templates, emails, bills)
-- ---------------------------------------------------------------------
create table notifications (
  id                  bigserial primary key,
  order_id            bigint references orders(id) on delete set null,
  event_id            bigint references order_events(id),
  channel             notify_channel not null,
  template            text not null,      -- e.g. order_accepted_pay_link, out_for_delivery, rate_us
  to_address          text not null,
  status              notify_status not null default 'queued',
  provider_message_id text unique,
  error               text,
  created_at          timestamptz not null default now(),
  sent_at             timestamptz
);
create index notifications_queue_idx on notifications (status) where status = 'queued';

-- ---------------------------------------------------------------------
-- Feedback (one per order, from the WhatsApp rating buttons)
-- ---------------------------------------------------------------------
create table feedback (
  order_id    bigint primary key references orders(id) on delete cascade,
  rating      smallint not null check (rating between 1 and 5),
  comment     text check (char_length(comment) <= 2000),
  replied_at  timestamptz,                -- owner followed up (flag ratings <= 3)
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Spending: cost of goods per order, CapEx, fees
-- ---------------------------------------------------------------------
create table expenses (
  id           bigserial primary key,
  spent_on     date not null default current_date,
  kind         expense_kind not null,
  description  text not null,
  amount_paise int not null check (amount_paise > 0),
  order_id     bigint references orders(id),   -- set when the cost belongs to one order
  shopping_line_id bigint unique,              -- set when logged from the shopping list
  created_at   timestamptz not null default now()
);
create index expenses_month_idx on expenses (spent_on);

-- ---------------------------------------------------------------------
-- Return-gift / bulk enquiries
-- ---------------------------------------------------------------------
create table enquiries (
  id                      bigserial primary key,
  name                    text not null,
  phone                   text not null,
  event                   text,
  event_date              date,
  quantity                int check (quantity > 0),
  budget_per_piece_paise  int check (budget_per_piece_paise > 0),
  notes                   text,
  status                  enquiry_status not null default 'new',
  quoted_paise            int,
  created_at              timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Shopping list lines. Filled automatically when an order is paid and
-- moves to "prepping" (its basket first, then its contents); the owner
-- can then change, remove or add lines freely.
-- ---------------------------------------------------------------------
create type shopping_source as enum ('auto', 'manual');

create table shopping_lines (
  id          bigserial primary key,
  order_id    bigint references orders(id) on delete cascade,  -- null for lines she adds
  item_id     int references items(id),
  label       text not null,                   -- editable: "Basket · Medium, round wicker"
  category    text not null default 'Other',
  qty         numeric(8,2) not null default 1 check (qty > 0),
  unit        text,                            -- "stems", "m", "pack"
  sort        smallint not null default 5,     -- 0 = baskets first
  source      shopping_source not null default 'manual',
  bought      boolean not null default false,
  removed     boolean not null default false,  -- soft delete keeps the history
  created_at  timestamptz not null default now(),
  check (source = 'manual' or order_id is not null)
);
create index shopping_lines_open_idx on shopping_lines (bought, removed);
alter table expenses add constraint expenses_shopping_line_fk
  foreign key (shopping_line_id) references shopping_lines(id) on delete set null;

create or replace function fill_shopping_list() returns trigger
language plpgsql as $$
begin
  if new.status = 'prepping' and old.status is distinct from 'prepping' then
    insert into shopping_lines (order_id, label, category, qty, sort, source)
    select new.id, 'Basket · ' || s.name || ', ' || new.vessel, 'Baskets', 1, 0, 'auto'
    from basket_sizes s where s.id = new.size_id;
    insert into shopping_lines (order_id, label, category, qty, sort, source)
    values (new.id, 'Gift card and envelope', 'Wrapping', 1, 1, 'auto');
    insert into shopping_lines (order_id, item_id, label, category, qty, sort, source)
    select new.id, oi.item_id, oi.item_name, c.name, oi.qty, 2 + c.sort, 'auto'
    from order_items oi join items i on i.id = oi.item_id join categories c on c.id = i.category_id
    where oi.order_id = new.id;
  elsif new.status = 'cancelled' and old.status = 'prepping' then
    -- drop what hasn't been bought yet; bought lines stay as a record
    update shopping_lines set removed = true where order_id = new.id and not bought;
  end if;
  return null;
end $$;
create trigger orders_fill_shopping after update of status on orders
  for each row execute function fill_shopping_list();

-- Orders entered by the owner (phone, WhatsApp, rush) skip the request
-- step and start as "accepted". Web orders must start as requests.
create or replace function guard_new_order() returns trigger
language plpgsql as $$
begin
  if new.status not in ('requested', 'accepted') then
    raise exception 'New orders start as requested or accepted (move to prepping once paid)';
  end if;
  if new.status = 'accepted' and new.source = 'web' then
    raise exception 'Website orders start as requests';
  end if;
  if new.is_rush and new.source = 'web' then
    raise exception 'Rush orders are taken by phone only';
  end if;
  if new.status = 'accepted' then new.accepted_at := coalesce(new.accepted_at, now()); end if;
  return new;
end $$;
create trigger orders_guard_insert before insert on orders
  for each row execute function guard_new_order();

-- ---------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------

-- Shopping list: grouped view of the editable lines (see shopping_lines)
create view shopping_list with (security_invoker = true) as
select label                                   as item,
       category,
       sum(qty)                                as qty,
       unit,
       min(o.delivery_date)                    as earliest_delivery,
       coalesce(string_agg(o.ref, ', ' order by o.delivery_date), 'Added by you') as orders,
       bool_and(bought)                        as bought
from shopping_lines l
left join orders o on o.id = l.order_id
where not l.removed
group by label, category, unit, l.sort
order by l.sort, label;

-- Monthly business summary (months in India time)
create view monthly_summary with (security_invoker = true) as
with m as (
  select generate_series(
           date_trunc('month', (select min(created_at) from orders) at time zone 'Asia/Kolkata'),
           date_trunc('month', now() at time zone 'Asia/Kolkata'),
           interval '1 month')::date as month
),
o as (
  select date_trunc('month', created_at at time zone 'Asia/Kolkata')::date as month,
         count(*)                                          as requests,
         count(*) filter (where accepted_at is not null)   as accepted,
         count(*) filter (where status = 'declined')       as declined,
         count(*) filter (where status = 'expired')        as expired,
         count(*) filter (where status = 'cancelled')      as cancelled,
         count(*) filter (where status = 'delivered')      as delivered,
         count(*) filter (where status in ('requested','accepted','prepping','arranging','shipping')) as pending
  from orders group by 1
),
p as (
  select date_trunc('month', paid_at at time zone 'Asia/Kolkata')::date as month,
         sum(amount_paise) as collected
  from payments where status = 'paid' group by 1
),
r as (
  select date_trunc('month', created_at at time zone 'Asia/Kolkata')::date as month,
         sum(amount_paise) filter (where kind = 'cash')         as cash_refunds,
         sum(amount_paise) filter (where kind = 'store_credit') as credit_issued
  from refunds where status <> 'failed' group by 1
),
e as (
  select date_trunc('month', spent_on)::date as month,
         sum(amount_paise) filter (where kind = 'cogs')  as cogs,
         sum(amount_paise) filter (where kind = 'capex') as capex,
         sum(amount_paise) filter (where kind = 'fees')  as fees,
         sum(amount_paise) filter (where kind = 'other') as other
  from expenses group by 1
),
f as (
  select date_trunc('month', created_at at time zone 'Asia/Kolkata')::date as month,
         round(avg(rating), 2) as avg_rating, count(*) as ratings,
         count(*) filter (where rating <= 3) as low_ratings
  from feedback group by 1
)
select m.month,
       coalesce(o.requests, 0)  as requests,
       coalesce(o.accepted, 0)  as accepted,
       coalesce(o.declined, 0)  as declined,
       coalesce(o.expired, 0)   as expired,
       coalesce(o.cancelled, 0) as cancelled,
       coalesce(o.delivered, 0) as delivered,
       coalesce(o.pending, 0)   as pending,
       coalesce(p.collected, 0) - coalesce(r.cash_refunds, 0)        as revenue_paise,
       coalesce(r.cash_refunds, 0)                                    as cash_refunds_paise,
       coalesce(r.credit_issued, 0)                                   as credit_issued_paise,
       coalesce(e.cogs, 0)                                            as cogs_paise,
       coalesce(p.collected, 0) - coalesce(r.cash_refunds, 0) - coalesce(e.cogs, 0) as gross_profit_paise,
       case when coalesce(p.collected, 0) - coalesce(r.cash_refunds, 0) > 0
            then round(100.0 * (coalesce(p.collected, 0) - coalesce(r.cash_refunds, 0) - coalesce(e.cogs, 0))
                       / (coalesce(p.collected, 0) - coalesce(r.cash_refunds, 0)), 1)
       end                                                            as gross_margin_pct,
       coalesce(e.capex, 0)                                           as capex_paise,
       coalesce(e.fees, 0) + coalesce(e.other, 0)                     as opex_paise,
       coalesce(p.collected, 0) - coalesce(r.cash_refunds, 0) - coalesce(e.cogs, 0)
         - coalesce(e.fees, 0) - coalesce(e.other, 0)                 as operating_profit_paise,
       f.avg_rating,
       coalesce(f.ratings, 0)     as ratings,
       coalesce(f.low_ratings, 0) as low_ratings
from m
left join o using (month) left join p using (month) left join r using (month)
left join e using (month) left join f using (month)
order by m.month desc;

-- ---------------------------------------------------------------------
-- Public order lookup by secret token (the tracking page)
-- Returns only what the customer needs; no ids, no owner notes.
-- ---------------------------------------------------------------------
create or replace function track_order(p_token uuid)
returns table (
  ref text, status order_status, delivery_date date, delivery_slot text,
  recipient_name text, card_message text, size_name text, preset_name text,
  total_paise int, pay_by date, paid boolean,
  events jsonb
)
language sql stable security definer set search_path = public as $$
  select o.ref, o.status, o.delivery_date, o.delivery_slot,
         o.recipient_name, o.card_message, s.name, p.name,
         o.total_paise, o.pay_by, o.paid_at is not null,
         coalesce((select jsonb_agg(jsonb_build_object('status', e.to_status, 'at', e.created_at) order by e.created_at)
                   from order_events e where e.order_id = o.id), '[]'::jsonb)
  from orders o
  join basket_sizes s on s.id = o.size_id
  left join presets p on p.id = o.preset_id
  where o.tracking_token = p_token;
$$;

-- ---------------------------------------------------------------------
-- Row-level security
--   anon/authenticated: read the active catalogue only.
--   owners: everything.
--   The site's server uses the service-role key (bypasses RLS) for
--   creating requests, webhooks and sending messages. That key never
--   reaches the browser.
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'settings','owners','delivery_areas','basket_sizes','categories','items','presets',
    'preset_items','offers','blocked_dates','customers','store_credit_ledger','orders',
    'order_items','order_changes','order_events','payments','refunds','webhook_events',
    'notifications','feedback','expenses','enquiries','shopping_lines']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy owner_all on %I for all using (is_owner()) with check (is_owner())', t);
  end loop;
end $$;

create policy public_read on delivery_areas for select using (active);
create policy public_read on basket_sizes   for select using (active);
create policy public_read on categories     for select using (active);
create policy public_read on items          for select using (active);
create policy public_read on presets        for select using (active);
create policy public_read on preset_items   for select using (
  exists (select 1 from presets p where p.id = preset_id and p.active));
create policy public_read on offers         for select using (active and now() between starts_at and ends_at and code is null);
create policy public_read on blocked_dates  for select using (true);

revoke all on function track_order(uuid) from public;
grant execute on function track_order(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Seed: sizes and categories
-- ---------------------------------------------------------------------
insert into basket_sizes (code, name, price_paise, capacity, sort) values
  ('mini',   'Mini',   150000,  5, 1),
  ('small',  'Small',  250000, 10, 2),
  ('medium', 'Medium', 350000, 15, 3),
  ('large',  'Large',  500000, 20, 4);

insert into categories (name, sort) values
  ('Fruit', 1), ('Flowers', 2), ('Sweets', 3), ('Snacks', 4), ('Nuts & dry fruit', 5), ('Self-care', 6);

-- ---------------------------------------------------------------------
-- Plain-Postgres stub (local testing only; Supabase already has these):
--   create schema auth;
--   create table auth.users (id uuid primary key);
--   create function auth.uid() returns uuid language sql stable
--     as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
--   create role anon; create role authenticated;
-- =====================================================================
