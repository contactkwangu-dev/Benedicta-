-- Be.Needa V5 feature completion migration. Run AFTER migrations 001-003.
begin;
alter table products add column if not exists slug text;
alter table products add column if not exists description text not null default '';
alter table products add column if not exists gallery text[] not null default '{}';
alter table products add column if not exists materials text not null default '';
alter table products add column if not exists care text not null default '';
alter table products add column if not exists made_to_order boolean not null default false;
alter table products add column if not exists featured boolean not null default false;
alter table products add column if not exists bestseller boolean not null default false;
alter table products add column if not exists limited_edition boolean not null default false;
alter table products add column if not exists compare_at_price integer;
alter table products add column if not exists collection text;
alter table products add column if not exists archived_at timestamptz;
alter table products add column if not exists sales_count integer not null default 0;
alter table products add column if not exists updated_at timestamptz not null default now();
update products set slug=trim(both '-' from regexp_replace(lower(name),'[^a-z0-9]+','-','g'))||'-'||id where slug is null;
create unique index if not exists products_slug_unique on products(slug) where slug is not null;
alter table admins add column if not exists role text not null default 'owner' check(role in ('owner','manager','catalog','orders','support','marketing','viewer'));
create table if not exists admin_activity(id bigint generated always as identity primary key,actor uuid references auth.users,action text not null,entity text,entity_id text,details jsonb default '{}',created_at timestamptz not null default now());
create table if not exists collections(id bigint generated always as identity primary key,name text not null unique,slug text not null unique,description text default '',image text,active boolean not null default true,sort_order int default 0);
create table if not exists lookbook_items(id bigint generated always as identity primary key,title text,image text not null,caption text,active boolean default true,sort_order int default 0);
create table if not exists promo_codes(id bigint generated always as identity primary key,code text not null unique,kind text not null check(kind in ('percent','fixed')),amount numeric not null check(amount>0),starts_at timestamptz,ends_at timestamptz,usage_limit int,used_count int not null default 0,active boolean not null default true);
create table if not exists testimonials(id bigint generated always as identity primary key,customer_name text not null,quote text not null,active boolean not null default false,created_at timestamptz default now());
create table if not exists page_content(page_key text primary key,title text,body text,updated_at timestamptz default now());
alter table settings add column if not exists exchange_rates jsonb not null default '{"NGN":1,"USD":0.000666667,"GBP":0.0005,"EUR":0.000571429}'::jsonb;
alter table settings add column if not exists shipping_fee integer not null default 0 check(shipping_fee>=0);
alter table settings add column if not exists updated_at timestamptz default now();
alter table orders add column if not exists payment_proof text;
alter table orders add column if not exists tracking_number text;
alter table orders add column if not exists shipping_fee integer not null default 0;
alter table orders add column if not exists exchange_rate numeric;
alter table orders add column if not exists amount_ngn numeric;
alter table orders add column if not exists status_history jsonb not null default '[]';
alter table orders add column if not exists cancelled_at timestamptz;
create table if not exists order_events(id bigint generated always as identity primary key,order_id bigint references orders on delete cascade,event text not null,note text,visible_to_customer boolean default true,created_at timestamptz default now());
create table if not exists rate_limit_events(id bigint generated always as identity primary key,scope text not null,subject text not null,created_at timestamptz default now());
create index if not exists rate_limit_lookup on rate_limit_events(scope,subject,created_at desc);
create or replace function log_admin_activity() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into admin_activity(actor,action,entity,entity_id,details) values(auth.uid(),tg_op,tg_table_name,coalesce(new.id::text,old.id::text),case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end); if tg_op='DELETE' then return old; else return new; end if; end $$;
drop trigger if exists product_admin_audit on products;
create trigger product_admin_audit after insert or update or delete on products for each row when (auth.uid() is not null and is_admin()) execute function log_admin_activity();
create or replace function restore_stock_on_cancel() returns trigger language plpgsql security definer set search_path=public as $$
declare line jsonb;
begin
 if old.status is distinct from 'Cancelled' and new.status='Cancelled' and old.cancelled_at is null then
  for line in select * from jsonb_array_elements(coalesce(old.items,'[]'::jsonb)) loop
   update variants set stock=stock+(line->>'qty')::int where id=(line->>'variant')::bigint;
  end loop;
  new.cancelled_at=now();
  insert into order_events(order_id,event,note) values(new.id,'Cancelled','Stock restored automatically.');
 end if;
 return new;
end $$;
drop trigger if exists orders_restore_stock on orders;
create trigger orders_restore_stock before update of status on orders for each row execute function restore_stock_on_cancel();
create or replace function record_order_status() returns trigger language plpgsql security definer set search_path=public as $$
begin if old.status is distinct from new.status then new.status_history=coalesce(old.status_history,'[]'::jsonb)||jsonb_build_object('status',new.status,'at',now()); insert into order_events(order_id,event,note) values(new.id,new.status,'Order status updated'); end if; return new; end $$;
drop trigger if exists orders_status_event on orders;
create trigger orders_status_event before update of status on orders for each row execute function record_order_status();
create or replace function check_rate_limit(p_scope text,p_subject text,p_limit int default 10,p_window_seconds int default 60) returns boolean language plpgsql security definer set search_path=public as $$
declare n int;
begin delete from rate_limit_events where created_at<now()-interval '1 day'; select count(*) into n from rate_limit_events where scope=p_scope and subject=p_subject and created_at>now()-make_interval(secs=>p_window_seconds); if n>=p_limit then return false; end if; insert into rate_limit_events(scope,subject) values(p_scope,p_subject); return true; end $$;
drop function if exists public_track_order(text,text);
create function public_track_order(p_ref text,p_phone text) returns table(ref text,total int,status text,tracking_number text,status_history jsonb,currency text,shipping_fee int,created_at timestamptz,payment_proof boolean) language sql security definer set search_path=public as $$
 select o.ref,o.total,o.status,o.tracking_number,o.status_history,o.currency,o.shipping_fee,o.created_at,(o.payment_proof is not null) from orders o where o.ref=p_ref and o.customer->>'phone'=p_phone limit 1
$$;
alter table admin_activity enable row level security;
alter table collections enable row level security;
alter table lookbook_items enable row level security;
alter table promo_codes enable row level security;
alter table testimonials enable row level security;
alter table page_content enable row level security;
alter table order_events enable row level security;
alter table rate_limit_events enable row level security;
do $$ begin
 create policy admin_activity_read on admin_activity for select using(is_admin());
 create policy admin_activity_write on admin_activity for insert with check(is_admin());
 create policy collections_public_read on collections for select using(active or is_admin());
 create policy collections_admin_write on collections for all using(is_admin()) with check(is_admin());
 create policy lookbook_public_read on lookbook_items for select using(active or is_admin());
 create policy lookbook_admin_write on lookbook_items for all using(is_admin()) with check(is_admin());
 create policy promos_admin_only on promo_codes for all using(is_admin()) with check(is_admin());
 create policy testimonials_public_read on testimonials for select using(active or is_admin());
 create policy testimonials_admin_write on testimonials for all using(is_admin()) with check(is_admin());
 create policy pages_public_read on page_content for select using(true);
 create policy pages_admin_write on page_content for all using(is_admin()) with check(is_admin());
 create policy order_events_admin_read on order_events for select using(is_admin());
 create policy order_events_customer_read on order_events for select using(exists(select 1 from orders o where o.id=order_id and o.user_id=auth.uid()));
 create policy rate_limit_admin_only on rate_limit_events for all using(is_admin()) with check(is_admin());
exception when duplicate_object then null; end $$;

create or replace function can_manage(p_permission text) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from admins where user_id=auth.uid() and
  (role='owner' or role='manager' or
   (role='catalog' and p_permission='catalog') or
   (role='orders' and p_permission='orders') or
   (role='support' and p_permission in ('orders','customers')) or
   (role='marketing' and p_permission in ('marketing','content'))))
$$;
drop policy if exists w on products;
create policy products_catalog_write on products for all using(can_manage('catalog')) with check(can_manage('catalog'));
drop policy if exists w on variants;
create policy variants_catalog_write on variants for all using(can_manage('catalog')) with check(can_manage('catalog'));
drop policy if exists a on orders;
create policy orders_admin_manage on orders for all using(can_manage('orders')) with check(can_manage('orders'));
create policy orders_view_read on orders for select using(is_admin());
drop policy if exists a on settings;
create policy settings_owner_manage on settings for all using(can_manage('owner')) with check(can_manage('owner'));
create policy settings_public_read on settings for select using(true);
drop policy if exists images_admin on storage.objects;
create policy images_admin on storage.objects for all using(bucket_id='images' and (can_manage('catalog') or can_manage('content'))) with check(bucket_id='images' and (can_manage('catalog') or can_manage('content')));
drop policy if exists collections_admin_write on collections;
create policy collections_admin_write on collections for all using(can_manage('content')) with check(can_manage('content'));
drop policy if exists lookbook_admin_write on lookbook_items;
create policy lookbook_admin_write on lookbook_items for all using(can_manage('content')) with check(can_manage('content'));
drop policy if exists promos_admin_only on promo_codes;
create policy promos_admin_only on promo_codes for all using(can_manage('marketing')) with check(can_manage('marketing'));
drop policy if exists testimonials_admin_write on testimonials;
create policy testimonials_admin_write on testimonials for all using(can_manage('content')) with check(can_manage('content'));
drop policy if exists pages_admin_write on page_content;
create policy pages_admin_write on page_content for all using(can_manage('content')) with check(can_manage('content'));
drop policy if exists admin_activity_read on admin_activity;
create policy admin_activity_read on admin_activity for select using(can_manage('owner'));
drop policy if exists admin_activity_write on admin_activity;
create policy admin_activity_write on admin_activity for insert with check(is_admin());
drop policy if exists admin_activity_write on admin_activity;
create policy admins_self_read on admins for select using(user_id=auth.uid() or can_manage('owner'));
create policy admins_owner_write on admins for all using(can_manage('owner')) with check(can_manage('owner'));

create or replace function place_order(customer jsonb,items jsonb,cur text) returns json language plpgsql security definer set search_path=public as $$
declare i record; p int; t int:=0; fee int:=0; rate numeric:=1; r text:='BN-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)); lines jsonb:='[]';
begin
 if not check_rate_limit('order',coalesce(customer->>'phone','unknown'),5,3600) then raise exception 'Too many order attempts. Please try again later.'; end if;
 if coalesce(jsonb_array_length(items),0) not between 1 and 20 or coalesce(customer->>'phone','')='' or coalesce(customer->>'address','')='' then raise exception 'Invalid order'; end if;
 select shipping_fee,coalesce((exchange_rates->>cur)::numeric,1) into fee,rate from settings where id=1;
 for i in select * from jsonb_to_recordset(items) as x(id bigint,qty int) loop
  if i.qty is null or i.qty not between 1 and 10 then raise exception 'Invalid quantity'; end if;
  update variants v set stock=stock-i.qty from products pr where v.id=i.id and pr.id=v.product_id and pr.published and pr.archived_at is null and v.stock>=i.qty returning pr.price into p;
  if not found then raise exception 'An item is out of stock'; end if;
  t:=t+p*i.qty; update products set sales_count=sales_count+i.qty where id=(select product_id from variants where id=i.id); lines:=lines||jsonb_build_object('variant',i.id,'qty',i.qty,'price',p);
 end loop;
 insert into orders(ref,customer,items,total,currency,shipping_fee,exchange_rate,amount_ngn,user_id)
 values(r,customer,lines,t+fee,cur,fee,rate,t+fee,auth.uid());
 insert into order_events(order_id,event,note) select id,'Order placed','Your order has been received.' from orders where ref=r;
 return json_build_object('ref',r,'total',t+fee,'bank',(select bank from settings where id=1),'shipping_fee',fee,'exchange_rate',rate);
end$$;
grant execute on function public_track_order(text,text) to anon,authenticated;
revoke all on function check_rate_limit(text,text,int,int) from public,anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('payment-proofs','payment-proofs',false,5000000,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do nothing;
create or replace function order_ref_exists(p_ref text) returns boolean language sql security definer set search_path=public as $$ select exists(select 1 from orders where ref=p_ref) $$;
create policy payment_proof_upload on storage.objects for insert to anon,authenticated with check(bucket_id='payment-proofs' and name ~ '^BN-[A-F0-9]{10}/' and order_ref_exists(split_part(name,'/',1)));
create policy payment_proof_admin_read on storage.objects for select to authenticated using(bucket_id='payment-proofs' and is_admin());
create or replace function submit_payment_proof(p_ref text,p_phone text,p_url text) returns boolean language plpgsql security definer set search_path=public as $$
begin if p_url not like p_ref||'/%' then return false; end if; update orders set payment_proof=p_url where ref=p_ref and customer->>'phone'=p_phone and status='Awaiting Payment Verification'; return found; end $$;
grant execute on function submit_payment_proof(text,text,text) to anon,authenticated;

commit;
