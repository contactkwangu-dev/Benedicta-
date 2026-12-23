begin;
create table shipping_zones(state text primary key,fee int not null check(fee>=0));
alter table shipping_zones enable row level security;
create policy read_zones on shipping_zones for select using(true);
create policy edit_zones on shipping_zones for all using(can_manage('orders')) with check(can_manage('orders'));
alter table orders add column discount int not null default 0;
alter table subscribers add column token uuid not null default gen_random_uuid(), add column unsubscribed boolean not null default false, add column last_sent text;
create or replace function can_manage(p_permission text) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from admins where user_id=auth.uid() and (role='owner' or (role='manager' and p_permission<>'owner') or (role='catalog' and p_permission='catalog') or (role='orders' and p_permission='orders') or (role='support' and p_permission in ('orders','customers')) or (role='marketing' and p_permission in ('marketing','content'))))
$$;
create or replace function place_order(customer jsonb,items jsonb,cur text) returns json language plpgsql security definer set search_path=public as $$
declare i record; p int; t int:=0; fee int:=0; rate numeric:=1; pc promo_codes; disc int:=0; r text:='BN-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)); lines jsonb:='[]';
begin
 if not check_rate_limit('order',coalesce(customer->>'phone','unknown'),5,3600) then raise exception 'Too many order attempts. Please try again later.'; end if;
 if coalesce(jsonb_array_length(items),0) not between 1 and 20 or coalesce(customer->>'phone','')='' or coalesce(customer->>'address','')='' then raise exception 'Invalid order'; end if;
 select shipping_fee,coalesce((exchange_rates->>cur)::numeric,1) into fee,rate from settings where id=1;
 fee:=coalesce((select z.fee from shipping_zones z where lower(z.state)=lower(trim(customer->>'state'))),fee);
 for i in select * from jsonb_to_recordset(items) as x(id bigint,qty int) loop
  if i.qty is null or i.qty not between 1 and 10 then raise exception 'Invalid quantity'; end if;
  update variants v set stock=stock-i.qty from products pr where v.id=i.id and pr.id=v.product_id and pr.published and pr.archived_at is null and v.stock>=i.qty returning pr.price into p;
  if not found then raise exception 'An item is out of stock'; end if;
  t:=t+p*i.qty; update products set sales_count=sales_count+i.qty where id=(select product_id from variants where id=i.id); lines:=lines||jsonb_build_object('variant',i.id,'qty',i.qty,'price',p);
 end loop;
 if coalesce(trim(customer->>'promo'),'')<>'' then
  select * into pc from promo_codes where upper(code)=upper(trim(customer->>'promo')) and active and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>=now()) and (usage_limit is null or used_count<usage_limit) for update;
  if not found then raise exception 'This promo code is not valid'; end if;
  disc:=least(t,case when pc.kind='percent' then round(t*pc.amount/100)::int else pc.amount::int end);
  update promo_codes set used_count=used_count+1 where id=pc.id; t:=t-disc;
 end if;
 insert into orders(ref,customer,items,total,currency,shipping_fee,exchange_rate,amount_ngn,user_id,discount)
 values(r,customer,lines,t+fee,cur,fee,rate,t+fee,auth.uid(),disc);
 insert into order_events(order_id,event,note) select id,'Order placed','Your order has been received.' from orders where ref=r;
 return json_build_object('ref',r,'total',t+fee,'bank',(select bank from settings where id=1),'shipping_fee',fee,'exchange_rate',rate);
end$$;
commit;
