-- Return aggregate counts only. Never read the dispatcher secret value.
create function private.notification_summary() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not coalesce(private.is_admin(),false) or (auth.jwt()->>'aal') is distinct from 'aal2' then return null; end if;
  return jsonb_build_object(
    'scheduled',exists(select 1 from cron.job where jobname='espoza-order-notifications' and active),
    'linked',exists(select 1 from vault.secrets where name='espoza_order_notification_dispatch'),
    'channels',(select jsonb_object_agg(channel,to_jsonb(counts)-'channel') from (
      select c.channel,
        count(q.order_id) filter(where q.failed_at is null and q.sent_at is null) pending,
        count(q.sent_at) accepted,count(q.failed_at) failed
      from (values ('telegram'),('email')) c(channel)
      left join private.order_notification_outbox q using(channel)
      group by c.channel
    ) counts)
  );
end;
$$;
create function public.espoza_notification_summary() returns jsonb
language sql stable security invoker set search_path=''
return private.notification_summary();
revoke all on function private.notification_summary(),public.espoza_notification_summary() from public,anon,authenticated;
grant execute on function private.notification_summary(),public.espoza_notification_summary() to authenticated;
