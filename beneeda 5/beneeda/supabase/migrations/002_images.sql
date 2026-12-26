create table site_images(key text primary key,url text not null);
alter table site_images enable row level security;
create policy r on site_images for select using(true);
create policy w on site_images for all using(is_admin()) with check(is_admin());
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('images','images',true,5000000,array['image/jpeg','image/png','image/webp']);
create policy images_admin on storage.objects for all using(bucket_id='images' and is_admin()) with check(bucket_id='images' and is_admin());
insert into products(name,price,category,image) values
('Royal Elegance Dress',45000,'Dresses','/p1.jpg'),('Timeless Grace Set',52000,'Sets','/p2.jpg'),
('Dreamscape Dress',48000,'Dresses','/p3.jpg'),('Modern Muse Top',38000,'Tops','/p4.jpg');
-- Starting stock is 0: set your real quantities in the Supabase table "variants".
insert into variants(product_id,size,color,stock) select p.id,s,'As shown',0 from products p cross join unnest(array['S','M','L']) s;
