-- App-level additions on top of the base schema.

alter table orders add column payment_link_url text;
alter table orders add column credit_offered_paise int not null default 0 check (credit_offered_paise >= 0);

-- Store-credit balance per customer
create view customer_credit with (security_invoker = true) as
select customer_id, sum(amount_paise)::int as balance_paise
from store_credit_ledger group by customer_id;

-- Run by the hourly job (service role only).
--  * requests not answered in time  -> expired
--  * confirmed but unpaid past pay_by -> expired
--  * paid early and prep day reached  -> prepping (fills the shopping list)
create or replace function run_order_housekeeping()
returns table (order_id bigint, ref text, new_status order_status)
language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  perform set_config('app.actor', 'system', true);

  perform set_config('app.note', 'No reply within the response window', true);
  return query
  update orders o set status = 'expired', close_reason = 'Not answered in time'
  where o.status = 'requested' and o.respond_by < now()
  returning o.id, o.ref, o.status;

  perform set_config('app.note', 'Payment not received by the due date', true);
  return query
  update orders o set status = 'expired', close_reason = 'Not paid by due date'
  where o.status = 'accepted' and o.paid_at is null and o.pay_by < today
  returning o.id, o.ref, o.status;

  perform set_config('app.note', 'Prep day reached', true);
  return query
  update orders o set status = 'prepping'
  where o.status = 'accepted' and o.paid_at is not null and o.pay_by <= today
  returning o.id, o.ref, o.status;
end $$;

revoke all on function run_order_housekeeping() from public, anon, authenticated;

-- Orders the hourly job should remind about (unpaid, due tomorrow or today)
create view payment_reminders with (security_invoker = true) as
select o.id, o.ref, o.pay_by, o.payment_link_url, c.phone, c.name
from orders o join customers c on c.id = o.customer_id
where o.status = 'accepted' and o.paid_at is null
  and o.pay_by between (now() at time zone 'Asia/Kolkata')::date
                   and (now() at time zone 'Asia/Kolkata')::date + 1;

-- Keep the message text with each notification so log-only mode is readable
alter table notifications add column body text;

-- "Remove" in the dashboard archives an item (old orders still point at it)
alter table items add column archived boolean not null default false;

-- Owner's monthly view also needs who/what for each feedback
create view feedback_list with (security_invoker = true) as
select f.order_id, o.ref, c.name as customer, coalesce(p.name, 'Build your own · ' || s.name) as basket,
       f.rating, f.comment, f.replied_at, f.created_at, c.phone
from feedback f
join orders o on o.id = f.order_id
join customers c on c.id = o.customer_id
join basket_sizes s on s.id = o.size_id
left join presets p on p.id = o.preset_id;

-- Create a request (order + items) in one transaction.
-- Called only from the server with the service key, after validation.
create or replace function create_order(p jsonb)
returns table (id bigint, ref text, tracking_token uuid)
language plpgsql security definer set search_path = public as $$
declare
  v_customer uuid;
  v_order orders%rowtype;
begin
  insert into customers (name, phone, email)
  values (p->>'customer_name', p->>'customer_phone', nullif(p->>'customer_email', ''))
  on conflict (phone) do update
    set name = excluded.name, email = coalesce(excluded.email, customers.email)
  returning customers.id into v_customer;

  perform set_config('app.actor', coalesce(p->>'actor', 'customer'), true);

  insert into orders (
    customer_id, size_id, preset_id, source, is_rush, status,
    delivery_date, delivery_slot, recipient_name, recipient_phone, address_line, pincode,
    card_message, customer_note, call_requested, owner_note,
    size_price_paise, delivery_fee_paise, discount_paise, offer_id, vessel, respond_by
  ) values (
    v_customer, (p->>'size_id')::smallint, nullif(p->>'preset_id', '')::int,
    coalesce(p->>'source', 'web')::order_source, coalesce((p->>'is_rush')::boolean, false),
    coalesce(p->>'status', 'requested')::order_status,
    (p->>'delivery_date')::date, nullif(p->>'delivery_slot', ''), p->>'recipient_name',
    nullif(p->>'recipient_phone', ''), p->>'address_line', p->>'pincode',
    nullif(p->>'card_message', ''), nullif(p->>'customer_note', ''),
    coalesce((p->>'call_requested')::boolean, false), nullif(p->>'owner_note', ''),
    (p->>'size_price_paise')::int, coalesce((p->>'delivery_fee_paise')::int, 0),
    coalesce((p->>'discount_paise')::int, 0), nullif(p->>'offer_id', '')::int,
    p->>'vessel', (p->>'respond_by')::timestamptz
  ) returning * into v_order;

  insert into order_items (order_id, item_id, item_name, slot_weight, qty)
  select v_order.id, i.id, i.name, i.slot_weight, (x->>'qty')::smallint
  from jsonb_array_elements(coalesce(p->'items', '[]'::jsonb)) x
  join items i on i.id = (x->>'item_id')::int;

  return query select v_order.id, v_order.ref, v_order.tracking_token;
end $$;
revoke all on function create_order(jsonb) from public, anon, authenticated;

-- One call = one transaction: sets who did it, applies allowed fields, moves the status.
create or replace function transition_order(
  p_id bigint, p_to order_status, p_actor event_actor, p_note text default null, p_patch jsonb default '{}'::jsonb)
returns orders
language plpgsql security definer set search_path = public as $$
declare v orders%rowtype;
begin
  perform set_config('app.actor', p_actor::text, true);
  perform set_config('app.note', coalesce(p_note, ''), true);
  update orders set
    status            = coalesce(p_to, status),
    pay_by            = coalesce((p_patch->>'pay_by')::date, pay_by),
    paid_at           = coalesce((p_patch->>'paid_at')::timestamptz, paid_at),
    payment_link_url  = coalesce(p_patch->>'payment_link_url', payment_link_url),
    close_reason      = coalesce(p_patch->>'close_reason', close_reason),
    credit_used_paise = coalesce((p_patch->>'credit_used_paise')::int, credit_used_paise),
    owner_note        = coalesce(p_patch->>'owner_note', owner_note)
  where id = p_id
  returning * into v;
  if not found then raise exception 'Order % not found', p_id; end if;
  return v;
end $$;
revoke all on function transition_order(bigint, order_status, event_actor, text, jsonb) from public, anon, authenticated;
