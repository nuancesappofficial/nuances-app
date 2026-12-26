-- 後台警告推播：Supabase 每 10 分鐘自己檢查一次，快滿、被鎖、連不上時用 ntfy 推到手機。電腦和控制台都不用開。
-- 跑在資料庫裡而不是 GitHub：2026-12 專案被鎖（402）時 GitHub 那邊讀不到金鑰全部失敗，但 pg_cron 照常在跑。
-- 可以重複執行。需要 Vault 裡的 ntfy_topic（跟發文提醒同一個 topic）和 public_api_key（App 裡公開的那把 key）。
-- 門檻要跟 scripts/backend.py 一致（test_backend.py 會檢查）。只送用量數字，不送任何使用者資料。

create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.backend_alert_log (   -- 每種警告上次什麼時候推過，避免一直吵
  key text primary key,
  sent_at timestamptz,
  request_id bigint       -- 查 net._http_response 用：沒送成功就清掉 sent_at，下次重送
);
create table if not exists public.backend_probe (        -- 敲登入 / 檔案服務的結果（pg_net 是非同步，下一輪才讀得到）
  name text primary key,
  path text not null,
  request_id bigint,
  code int,
  fails int not null default 0,
  checked_at timestamptz
);
alter table public.backend_alert_log enable row level security;   -- 沒有 policy：App 讀寫不到
alter table public.backend_probe enable row level security;
revoke all on public.backend_alert_log, public.backend_probe from anon, authenticated;
insert into public.backend_probe (name, path) values ('登入', '/auth/v1/settings'), ('檔案', '/storage/v1/object/public/promo-media/__probe__')
  on conflict (name) do update set path = excluded.path;

-- 數字進、警告出；不連網、不寫資料，可以直接拿假數字測
create or replace function public.backend_alerts(m jsonb)
returns table (key text, urgent boolean, title text, body text)
language sql immutable set search_path = '' as $$
  with u as (
    select k, name, (m->>k)::numeric used, lim, todo from (values
      ('storage', '檔案空間', 1000000000::numeric, '跟 Claude 說「清理 Supabase 空間」。'),
      ('db', '資料庫', 500000000::numeric, '跟 Claude 說「清理 Supabase 資料庫」。')) v(k, name, lim, todo)),
  s as (select u.*, case when used >= lim then 100 when used >= lim * 0.9 then 90 when used >= lim * 0.8 then 80
                         when used >= lim * 0.7 then 70 end step from u)
  select 'down-' || p.name, true,
    case when p.code = 402 then p.name || '服務被 Supabase 鎖住了，使用者現在不能用' else p.name || '服務連不上' end,
    case when p.code = 402 then '用量超過方案上限。清空間不會馬上解鎖，升級方案才會。' else '狀態碼 ' || p.code || '。先看 status.supabase.com，再跟 Claude 說。' end
    from jsonb_to_recordset(m->'probes') p(name text, code int, fails int) where p.code = 402 or p.fails >= 2
  union all
  select k || '-' || step, step >= 90, name || '用了免費上限的 ' || floor(used / lim * 100) || '%',
    round(used / 1000000) || ' MB / ' || round(lim / 1000000) || ' MB。' || todo from s where step is not null
  union all
  select 'soon', false, '照目前速度，檔案空間 60 天內會滿', '近 30 天新增 ' || round((m->>'grow30')::numeric / 1000000) || ' MB。跟 Claude 說「看 Supabase 什麼長得快」。'
    where (m->>'storage')::numeric < 900000000 and (m->>'grow30')::numeric > 0
      and (1000000000 - (m->>'storage')::numeric) / (m->>'grow30')::numeric * 30 <= 60
  union all
  select 'dup', false, '有 ' || round((m->>'dup')::numeric / 1000000) || ' MB 重複的照片', '舊版 App 還在重複上傳，請 Claude 再清一次。'
    where (m->>'dup')::numeric >= 50000000
  union all
  select 'errors', false, '24 小時內有 ' || (m->>'error_users') || ' 個人遇到錯誤', '打開控制台「總覽 → 後台」看是哪一種。'
    where (m->>'error_users')::int >= 5
  union all
  select 'cron', false, '定時工作 24 小時內失敗 ' || (m->>'cron_failed') || ' 次', '準時發文可能受影響，跟 Claude 說。'
    where (m->>'cron_failed')::int > 0
$$;

create or replace function public.backend_push(topic text, title text, body text, urgent boolean) returns bigint
language sql security definer set search_path = '' as $$
  select net.http_post(url := 'https://ntfy.sh/', body := jsonb_build_object('topic', topic, 'title', title, 'message', body,
    'priority', case when urgent then 5 else 4 end, 'tags', jsonb_build_array(case when urgent then 'rotating_light' else 'warning' end)))
$$;

create or replace function public.backend_check() returns void
language plpgsql security definer set search_path = '' as $$
declare
  topic text; api_key text; base text; m jsonb; a record; p record; r record;
begin
  select decrypted_secret into topic from vault.decrypted_secrets where name = 'ntfy_topic';
  select decrypted_secret into api_key from vault.decrypted_secrets where name = 'public_api_key';
  select decrypted_secret into base from vault.decrypted_secrets where name = 'project_url';
  if topic is null or api_key is null or base is null then
    raise exception 'backend_check: vault 少了 ntfy_topic / public_api_key / project_url';   -- 控制台會看到定時工作失敗
  end if;

  -- 上次推播沒送成功的，當作沒送過
  update public.backend_alert_log l set sent_at = null from net._http_response h
    where h.id = l.request_id and h.status_code is distinct from 200;

  -- 讀上一輪敲門的結果，再敲下一輪。檔案那條敲一個不存在的檔：400 / 404 = 服務活著
  for p in select * from public.backend_probe loop
    select h.status_code into r from net._http_response h where h.id = p.request_id;
    if found then
      if r.status_code in (200, 400, 404) then
        if p.fails >= 2 or p.code = 402 then
          perform public.backend_push(topic, '✅ ' || p.name || '服務恢復了', '使用者可以正常使用了。', false);
          delete from public.backend_alert_log where key = 'down-' || p.name;
        end if;
        update public.backend_probe set code = r.status_code, fails = 0, checked_at = now() where name = p.name;
      else
        update public.backend_probe set code = coalesce(r.status_code, 0), fails = p.fails + 1, checked_at = now() where name = p.name;
      end if;
    end if;
    update public.backend_probe set request_id = net.http_get(url := base || p.path,
      headers := jsonb_build_object('apikey', api_key), timeout_milliseconds := 15000) where name = p.name;
  end loop;

  select jsonb_build_object(
    'db', pg_database_size(current_database()),
    'storage', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
    'grow30', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects
      where bucket_id in ('cached-images', 'audio_cache') and created_at > now() - interval '30 days'),
    'dup', (select coalesce(sum(x), 0) from (select sum((metadata->>'size')::bigint) - max((metadata->>'size')::bigint) x
      from storage.objects where bucket_id = 'cached-images' group by split_part(name, '/', 1), metadata->>'eTag' having count(*) > 1) d),
    'error_users', (select count(distinct user_id) from public.app_diagnostic_logs where level = 'error' and occurred_at > now() - interval '24 hours'),
    'cron_failed', (select count(*) from cron.job_run_details where status = 'failed' and start_time > now() - interval '24 hours'),
    'probes', (select jsonb_agg(jsonb_build_object('name', name, 'code', coalesce(code, 200), 'fails', fails)) from public.backend_probe)
  ) into m;

  -- 同一種警告：緊急的每天提醒一次，其他的 3 天一次；用量跨過下一級（70 → 80 → 90 → 100%）會馬上再推
  for a in select * from public.backend_alerts(m) loop
    if not exists (select 1 from public.backend_alert_log l where l.key = a.key
                   and l.sent_at > now() - case when a.urgent then interval '1 day' else interval '3 days' end) then
      insert into public.backend_alert_log (key, sent_at, request_id)
        values (a.key, now(), public.backend_push(topic, case when a.urgent then '🚨 ' else '⚠️ ' end || a.title, a.body, a.urgent))
        on conflict (key) do update set sent_at = excluded.sent_at, request_id = excluded.request_id;
    end if;
  end loop;
end $$;

revoke execute on function public.backend_alerts(jsonb), public.backend_push(text, text, text, boolean), public.backend_check()
  from public, anon, authenticated;

select cron.unschedule('backend-check') where exists (select 1 from cron.job where jobname = 'backend-check');
select cron.schedule('backend-check', '*/10 * * * *', 'select public.backend_check()');
