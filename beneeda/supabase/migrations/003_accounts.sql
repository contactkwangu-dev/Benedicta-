alter table orders add column user_id uuid references auth.users default auth.uid();
create policy own on orders for select using(user_id=auth.uid());
create table subscribers(email text primary key check(length(email)<255),created_at timestamptz default now());
alter table subscribers enable row level security;
create policy join_list on subscribers for insert with check(true);
create policy admin_read on subscribers for select using(is_admin());
