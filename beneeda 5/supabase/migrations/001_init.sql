create table products(id bigint generated always as identity primary key,name text not null,price int not null check(price>=0),category text,image text,published boolean default true);
create table variants(id bigint generated always as identity primary key,product_id bigint references products on delete cascade,size text,color text,stock int not null check(stock>=0));
create table admins(user_id uuid primary key references auth.users);
create table settings(id int primary key default 1,bank text not null);
insert into settings values(1,'[ADD BANK NAME, ACCOUNT NAME AND NUMBER]');
create table orders(id bigint generated always as identity primary key,ref text unique,customer jsonb,items jsonb,total int,currency text,status text default 'Awaiting Payment Verification',created_at timestamptz default now());
create function is_admin() returns boolean language sql security definer set search_path=public as $$select exists(select 1 from admins where user_id=auth.uid())$$;
alter table products enable row level security;
alter table variants enable row level security;
alter table admins enable row level security;
alter table settings enable row level security;
alter table orders enable row level security;
create policy r on products for select using(published or is_admin());
create policy w on products for all using(is_admin()) with check(is_admin());
create policy r on variants for select using(true);
create policy w on variants for all using(is_admin()) with check(is_admin());
create policy a on settings for all using(is_admin()) with check(is_admin());
create policy a on orders for all using(is_admin()) with check(is_admin());
create function place_order(customer jsonb,items jsonb,cur text) returns json language plpgsql security definer set search_path=public as $$
declare i record; p int; t int:=0; r text:='BN-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)); lines jsonb:='[]';
begin
 if coalesce(jsonb_array_length(items),0) not between 1 and 20 or coalesce(customer->>'phone','')='' or coalesce(customer->>'address','')='' then raise exception 'Invalid order'; end if;
 for i in select * from jsonb_to_recordset(items) as x(id bigint,qty int) loop
  if i.qty is null or i.qty not between 1 and 10 then raise exception 'Invalid quantity'; end if;
  update variants v set stock=stock-i.qty from products pr where v.id=i.id and pr.id=v.product_id and pr.published and v.stock>=i.qty returning pr.price into p;
  if not found then raise exception 'An item is out of stock'; end if;
  t:=t+p*i.qty; lines:=lines||jsonb_build_object('variant',i.id,'qty',i.qty,'price',p);
 end loop;
 insert into orders(ref,customer,items,total,currency) values(r,customer,lines,t,cur);
 return json_build_object('ref',r,'total',t,'bank',(select bank from settings where id=1));
end$$;
