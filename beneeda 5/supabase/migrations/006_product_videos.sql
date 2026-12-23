alter table products add column if not exists videos text[] not null default '{}';
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('videos','videos',true,52428800,array['video/mp4','video/webm']) on conflict (id) do nothing;
create policy videos_admin on storage.objects for all
 using(bucket_id='videos' and is_admin()) with check(bucket_id='videos' and is_admin());
