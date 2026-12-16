-- Apply after community.sql, supabase-kv.sql, eventSpaces.sql,
-- system-announcements.sql, and supportInboxAttachments.sql when installed.
-- The server calls this with its service-role key.
create or replace function public.fxsnap_delete_anonymous_account(
  p_account_id text,
  p_device_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  anonymized_id text := 'deleted_' || replace(gen_random_uuid()::text, '-', '');
  deleted_message_ids uuid[];
  support_attachment_paths text[] := '{}';
begin
  if p_account_id !~ '^device_[a-f0-9]{32}$'
    or p_device_id !~ '^[a-zA-Z0-9_-]{16,128}$' then
    raise exception 'Invalid anonymous account identity.';
  end if;

  select coalesce(array_agg(id), '{}')
    into deleted_message_ids
    from public.fxsnap_community_messages
    where account_id = p_account_id;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'fxsnap_support_messages'
      and column_name = 'attachment_path'
  ) then
    execute $query$
      select coalesce(array_agg(message.attachment_path)
        filter (where message.attachment_path is not null), '{}')
      from public.fxsnap_support_messages message
      join public.fxsnap_support_conversations conversation
        on conversation.id = message.conversation_id
      where conversation.account_id = $1
    $query$
    into support_attachment_paths
    using p_account_id;
  end if;

  delete from public.fxsnap_community_reports
    where message_id = any(deleted_message_ids)
      or reporter_account_id = p_account_id;
  update public.fxsnap_community_reports
    set target_account_id = anonymized_id
    where target_account_id = p_account_id;

  update public.fxsnap_community_moderation_actions
    set actor_account_id = case when actor_account_id = p_account_id then anonymized_id else actor_account_id end,
        target_account_id = case when target_account_id = p_account_id then anonymized_id else target_account_id end,
        details = case
          when actor_account_id = p_account_id or target_account_id = p_account_id then '{}'::jsonb
          else details
        end
    where actor_account_id = p_account_id or target_account_id = p_account_id;
  delete from public.fxsnap_community_moderation_actions
    where target_message_id = any(deleted_message_ids);

  delete from public.fxsnap_community_push_queue
    where actor_account_id = p_account_id
      or recipient_account_id = p_account_id
      or object_id = any(deleted_message_ids);
  delete from public.fxsnap_community_notifications
    where recipient_account_id = p_account_id
      or object_id = any(deleted_message_ids);
  delete from public.fxsnap_community_events
    where object_id = any(deleted_message_ids);

  delete from public.fxsnap_community_reactions where account_id = p_account_id;
  delete from public.fxsnap_community_view_dedup where account_id = p_account_id;
  delete from public.fxsnap_community_share_dedup where account_id = p_account_id;
  delete from public.fxsnap_community_reposts where account_id = p_account_id;
  delete from public.fxsnap_community_saved_posts where account_id = p_account_id;
  delete from public.fxsnap_community_poll_votes where account_id = p_account_id;
  delete from public.fxsnap_community_follows
    where follower_account_id = p_account_id or followed_account_id = p_account_id;
  delete from public.fxsnap_community_blocks
    where blocker_account_id = p_account_id or blocked_account_id = p_account_id;
  delete from public.fxsnap_community_messages where account_id = p_account_id;
  delete from public.fxsnap_support_conversations where account_id = p_account_id;
  delete from public.fxsnap_community_profiles where account_id = p_account_id;

  if to_regclass('public.fxsnap_event_participants') is not null then
    execute 'delete from public.fxsnap_event_participants where account_id = $1'
      using p_account_id;
  end if;
  if to_regclass('public.fxsnap_event_spaces') is not null then
    execute 'delete from public.fxsnap_event_spaces where host_account_id = $1 or created_by_account_id = $1'
      using p_account_id;
  end if;
  if to_regclass('public.fxsnap_system_announcement_recipients') is not null then
    execute 'delete from public.fxsnap_system_announcement_recipients where recipient_account_id = $1'
      using p_account_id;
  end if;
  if to_regclass('public.fxsnap_system_announcement_push_receipts') is not null then
    execute 'delete from public.fxsnap_system_announcement_push_receipts where device_id = $1'
      using p_device_id;
  end if;
  if to_regclass('public.fxsnap_push_receipts') is not null then
    execute 'delete from public.fxsnap_push_receipts where device_id = $1'
      using p_device_id;
  end if;

  delete from public.fxsnap_anonymous_devices where device_id = p_device_id;
  delete from public.fxsnap_push_devices where device_id = p_device_id;
  delete from public.fxsnap_kv
    where key in (
      'fxsnap:account:user:' || p_account_id,
      'fxsnap:account:data:' || p_account_id,
      'fxsnap:free-analysis:' || p_device_id
    )
    or left(key, length('fxsnap:signal:' || p_device_id || ':')) = 'fxsnap:signal:' || p_device_id || ':'
    or (
      left(key, length('fxsnap:community:rate:')) = 'fxsnap:community:rate:'
      and right(key, length(p_account_id)) = p_account_id
    )
    or key = 'fxsnap:support:rate:' || p_account_id;
  update public.fxsnap_kv stored
    set value = coalesce((
      select jsonb_agg(item.value order by item.ordinality)
      from jsonb_array_elements(stored.value) with ordinality as item(value, ordinality)
      where coalesce(item.value ->> 'deviceId', '') <> p_device_id
    ), '[]'::jsonb)
    where left(stored.key, length('fxsnap:events:')) = 'fxsnap:events:'
      and jsonb_typeof(stored.value) = 'array'
      and exists (
        select 1
        from jsonb_array_elements(stored.value) item(value)
        where item.value ->> 'deviceId' = p_device_id
      );

  return jsonb_build_object('supportAttachmentPaths', support_attachment_paths);
end;
$$;

revoke all on function public.fxsnap_delete_anonymous_account(text, text) from public, anon, authenticated;
grant execute on function public.fxsnap_delete_anonymous_account(text, text) to service_role;
