-- Outbox avec déduplication et verrou de traitement pour confirmations et rappels.
alter table notification_logs add column if not exists idempotency_key text;
alter table notification_logs add column if not exists entity_id text;
alter table notification_logs add column if not exists payload jsonb not null default '{}'::jsonb;
alter table notification_logs add column if not exists attempt_count int not null default 0;
alter table notification_logs add column if not exists attempt_started_at timestamptz;
alter table notification_logs drop constraint if exists notification_logs_status_check;
alter table notification_logs add constraint notification_logs_status_check
  check (status in ('queued','processing','sent','delivered','failed','not_configured','skipped'));
create unique index if not exists notification_logs_idempotency_key_uq on notification_logs(idempotency_key) where idempotency_key is not null;
create index if not exists notification_logs_outbox_idx on notification_logs(status,updated_at) where status in ('queued','failed','not_configured');

create or replace function enqueue_notification_log(
  p_user_id uuid,p_event text,p_channel text,p_recipient text,p_idempotency_key text,p_entity_id text,p_payload jsonb
) returns uuid language plpgsql security definer set search_path=public as $$
declare v_id uuid;
begin
  if p_channel not in ('email','whatsapp') or nullif(trim(p_recipient),'') is null or nullif(trim(p_idempotency_key),'') is null then
    raise exception 'invalid_notification';
  end if;
  insert into notification_logs(user_id,event,channel,recipient,status,idempotency_key,entity_id,payload,attempt_count)
    values(p_user_id,p_event,p_channel,p_recipient,'queued',p_idempotency_key,p_entity_id,coalesce(p_payload,'{}'::jsonb),0)
    on conflict do nothing;
  select id into v_id from notification_logs where idempotency_key=p_idempotency_key;
  return v_id;
end $$;
revoke all on function enqueue_notification_log(uuid,text,text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function enqueue_notification_log(uuid,text,text,text,text,text,jsonb) to service_role;

create or replace function claim_notification_log(p_id uuid) returns boolean
language plpgsql security definer set search_path=public as $$
declare l notification_logs;
begin
  select * into l from notification_logs where id=p_id for update;
  if not found then return false; end if;
  if l.status in ('sent','delivered','skipped') then return false; end if;
  if l.status='processing' and l.attempt_started_at>now()-interval '5 minutes' then return false; end if;
  update notification_logs set status='processing',attempt_count=attempt_count+1,attempt_started_at=now(),updated_at=now(),error=null where id=p_id;
  return true;
end $$;
revoke all on function claim_notification_log(uuid) from public,anon,authenticated;
grant execute on function claim_notification_log(uuid) to service_role;
