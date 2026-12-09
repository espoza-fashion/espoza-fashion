-- Exercises published reels, member writes, moderation, and the admin push queue.
-- Rollback prevents fixture data and queued notifications from being published.
begin;

insert into public.store_reels(id,object_path,visible)
values
  ('e5900000-0000-0000-0000-000000000001','reels/e5900000-0000-0000-0000-000000000001/e5910000-0000-0000-0000-000000000001.mp4',true),
  ('e5900000-0000-0000-0000-000000000002','reels/e5900000-0000-0000-0000-000000000002/e5910000-0000-0000-0000-000000000002.mp4',false);

select set_config('qa.member',jsonb_build_object('sub',u.id,'role','authenticated','aal','aal1')::text,true)
from auth.users u where not exists(select 1 from public.admin_users a where a.user_id=u.id) limit 1;
select set_config('qa.admin',jsonb_build_object('sub',user_id,'role','authenticated','aal','aal2')::text,true)
from public.admin_users limit 1;

set local role anon;
do $$
begin
  if public.espoza_reel_engagement('e5900000-0000-0000-0000-000000000001')->>'likes' is distinct from '0' or
     public.espoza_reel_engagement('e5900000-0000-0000-0000-000000000002') is not null then
    raise exception 'Reel visibility was not enforced';
  end if;
  if has_function_privilege('anon','public.espoza_set_reel_like(uuid,boolean)','EXECUTE') or
     has_function_privilege('anon','public.espoza_add_reel_comment(uuid,uuid,text)','EXECUTE') then
    raise exception 'Anonymous interaction was allowed';
  end if;
end;
$$;

reset role;
set local role authenticated;
select set_config('request.jwt.claims',current_setting('qa.member'),true);
select public.espoza_set_reel_like('e5900000-0000-0000-0000-000000000001',true);
select public.espoza_set_reel_like('e5900000-0000-0000-0000-000000000001',true);
select public.espoza_add_reel_comment('e5900000-0000-0000-0000-000000000001','e5920000-0000-0000-0000-000000000001','Reel test comment');
select public.espoza_add_reel_comment('e5900000-0000-0000-0000-000000000001','e5920000-0000-0000-0000-000000000001','Reel test comment');

do $$
declare engagement jsonb;
begin
  engagement:=public.espoza_reel_engagement('e5900000-0000-0000-0000-000000000001');
  if engagement->>'likes' is distinct from '1' or engagement->>'liked' is distinct from 'true'
     or engagement->>'comment_count' is distinct from '1' or engagement#>>'{comments,0,mine}' is distinct from 'true' then
    raise exception 'Member reactions or retry behavior did not match';
  end if;
  if engagement->'comments'->0 ?| array['user_id','email','phone'] then raise exception 'Personal data was exposed'; end if;
  begin
    perform public.espoza_moderate_reel_comment('e5920000-0000-0000-0000-000000000001',true);
    raise exception using errcode='XX001',message='A member could moderate comments';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claims',current_setting('qa.admin'),true);
select public.espoza_delete_my_reel_comment('e5920000-0000-0000-0000-000000000001');
do $$
begin
  if public.espoza_reel_engagement('e5900000-0000-0000-0000-000000000001')->>'comment_count' is distinct from '1' then
    raise exception 'An account could delete another account comment';
  end if;
end;
$$;
select public.espoza_moderate_reel_comment('e5920000-0000-0000-0000-000000000001',true);
do $$
begin
  if public.espoza_reel_engagement('e5900000-0000-0000-0000-000000000001')->>'comment_count' is distinct from '0'
     or public.espoza_admin_reel_comments('e5900000-0000-0000-0000-000000000001')->0->>'hidden_at' is null then
    raise exception 'Moderation did not hide the comment';
  end if;
end;
$$;
select public.espoza_moderate_reel_comment('e5920000-0000-0000-0000-000000000001',false);
update public.store_reels set titles='{"en":"Second change in transaction"}' where id='e5900000-0000-0000-0000-000000000001';

reset role;
do $$
begin
  if (select count(*) from net.http_request_queue
      where url like '%/espoza-admin-push' and convert_from(body,'UTF8')::jsonb->>'type'='admin_activity')<>1 then
    raise exception 'The audit transaction did not queue exactly one push';
  end if;
  if exists (select 1 from net.http_request_queue where url like '%/espoza-admin-push'
      and convert_from(body,'UTF8') like '%Reel test comment%') then
    raise exception 'A comment was leaked into the push queue';
  end if;
end;
$$;

select set_config('request.jwt.claims',current_setting('qa.member'),true);
set local role authenticated;
select public.espoza_set_reel_like('e5900000-0000-0000-0000-000000000001',false);
select public.espoza_delete_my_reel_comment('e5920000-0000-0000-0000-000000000001');
do $$
begin
  if public.espoza_reel_engagement('e5900000-0000-0000-0000-000000000001')->>'likes' is distinct from '0' or
     public.espoza_reel_engagement('e5900000-0000-0000-0000-000000000001')->>'comment_count' is distinct from '0' then
    raise exception 'The member could not undo their reactions';
  end if;
end;
$$;
reset role;
select 'Reel engagement and admin push checks passed' as result;
rollback;
