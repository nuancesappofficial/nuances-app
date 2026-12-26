"""控制台「總覽 → 後台」：Supabase 用量、服務有沒有被鎖，快滿時在每個分頁上方警告。

2026-12 檔案超過免費版 1 GB，整個專案被鎖（402），所有人登不進去，事前沒有任何提示，所以有這頁。
- 警告線一律用「免費版」的上限算，就算目前付 Pro 也一樣：這樣才知道能不能降回免費版。
- 服務檢查跟用量查詢分開跑：專案被鎖時查詢還是會通（走管理 API），不能用它判斷。
- 看不到的：流量（egress）、每月活躍人數、帳單週期的平均用量，這些只有 Supabase 後台有。
"""
import requests

import analytics as A

MB = 1_000_000
FREE = {"storage": 1000 * MB, "db": 500 * MB}
WARN, BAD = 0.70, 0.90           # 用到免費上限的幾成
SOON_DAYS = 60                   # 照目前速度，幾天內會滿就警告
DUP_WARN = 50 * MB               # 重複照片超過這個量 = 舊版 App 還在重複上傳
ERR_USERS = 5                    # 24 小時內有幾個人遇到錯誤就警告
USER_BUCKETS = ("cached-images", "audio_cache")   # 跟著使用者長大的；推廣素材是自己上傳的，不拿來估速度
USAGE_URL = "https://supabase.com/dashboard/org/_/usage"

QUERY = f"""with f as (select bucket_id b, split_part(name, '/', 1) u, metadata->>'eTag' e,
    coalesce((metadata->>'size')::bigint, 0) s, created_at from storage.objects),
  err as (select user_id, category, event from app_diagnostic_logs where level = 'error' and occurred_at > now() - interval '24 hours')
  select json_build_object(
    'db', pg_database_size(current_database()),
    'buckets', (select coalesce(json_agg(x), '[]') from (select b, count(*) n, sum(s) bytes,
        coalesce(sum(s) filter (where created_at > now() - interval '30 days'), 0) d30 from f group by 1 order by 3 desc) x),
    'dup_bytes', (select coalesce(sum(extra), 0) from (select sum(s) - max(s) extra from f where b = 'cached-images'
        group by u, e having count(*) > 1) y),
    'tables', (select coalesce(json_agg(x), '[]') from (select schemaname || '.' || relname t, pg_total_relation_size(relid) bytes
        from pg_stat_user_tables order by 2 desc limit 6) x),
    'errors', (select json_build_object('n', count(*), 'users', count(distinct user_id)) from err),
    'top_errors', (select coalesce(json_agg(x), '[]') from (select category || ' / ' || event k, count(*) n, count(distinct user_id) users
        from err group by 1 order by 3 desc, 2 desc limit 5) x),
    'cron_failed', (select count(*) from cron.job_run_details where status = 'failed' and start_time > now() - interval '24 hours'))"""


def probe(creds):
    """真的去敲登入和檔案服務：被鎖時會回 402。"""
    if not creds:
        return []
    key = creds["service_key"]
    headers = {"apikey": key, **({"Authorization": f"Bearer {key}"} if key.startswith("eyJ") else {})}
    out = []
    for name, path in (("登入", "/auth/v1/settings"), ("檔案", "/storage/v1/bucket")):
        try:
            code = requests.get(creds["url"] + path, headers=headers, timeout=15).status_code
        except requests.RequestException:
            code = 0
        out.append({"name": name, "code": code, "ok": code == 200})
    return out


def _mb(b):
    return f"{b / MB:,.0f} MB"


def evaluate(raw, services):
    """用量 + 服務狀態 → 畫面要的數字和警告（最嚴重的排前面）。不連網，方便測試。"""
    alerts = []
    add = lambda level, title, todo: alerts.append({"level": level, "title": title, "todo": todo})
    for s in services:
        if s["code"] == 402:
            add("bad", f"{s['name']}服務被 Supabase 鎖住了（402）", "用量超過方案上限，使用者現在不能用。到 Supabase 用量頁看是哪一項，清空間不會馬上解鎖，升級才會。")
        elif not s["ok"]:
            add("bad", f"{s['name']}服務連不上（{s['code'] or '沒有回應'}）", "先確認這台電腦有網路，再看 status.supabase.com。")
    out = {"services": services, "url": USAGE_URL}
    if raw:
        used = {"storage": sum(b["bytes"] for b in raw["buckets"]), "db": raw["db"]}
        grow = sum(b["d30"] for b in raw["buckets"] if b["b"] in USER_BUCKETS)
        left = FREE["storage"] - used["storage"]
        days = 0 if left <= 0 else round(left / grow * 30) if grow else None
        for k, name, todo in (("storage", "檔案空間", "請 Claude 清理重複照片和舊的推廣素材，或先不要降回免費版。"),
                              ("db", "資料庫", "請 Claude 清理舊的紀錄（看下面哪張表最大）。")):
            r = used[k] / FREE[k]
            if r >= WARN:
                add("bad" if r >= BAD else "warn", f"{name}用了免費上限的 {r:.0%}（{_mb(used[k])} / {_mb(FREE[k])}）", todo)
        if days is not None and days <= SOON_DAYS and used["storage"] / FREE["storage"] < BAD:
            add("warn", f"照目前速度，檔案空間約 {days} 天後會滿", "請 Claude 看是什麼長得特別快。")
        if raw["dup_bytes"] >= DUP_WARN:
            add("warn", f"有 {_mb(raw['dup_bytes'])} 重複的照片", "舊版 App 還在重複上傳，請 Claude 再清一次。")
        if raw["errors"]["users"] >= ERR_USERS:
            add("warn", f"24 小時內有 {raw['errors']['users']} 個人遇到錯誤", "看下面的錯誤清單，請 Claude 查第一個。")
        if raw["cron_failed"]:
            add("warn", f"定時工作 24 小時內失敗 {raw['cron_failed']} 次", "準時發文可能受影響，請 Claude 查 promo-fire。")
        out.update({"usage": {k: {"used": used[k], "limit": FREE[k]} for k in used}, "grow30": grow, "days_left": days,
                    **{k: raw[k] for k in ("buckets", "dup_bytes", "tables", "errors", "top_errors", "cron_failed")}})
    alerts.sort(key=lambda a: a["level"] != "bad")
    return {**out, "alerts": alerts}


def state(creds):
    services = probe(creds)
    try:
        raw, err = A.sql(QUERY)[0]["json_build_object"], ""
    except Exception as e:   # 查詢壞了也要秀服務狀態，並且講出來，不能看起來像一切正常
        raw, err = None, str(e)[:200]
    out = evaluate(raw, services)
    if err:
        out["alerts"].append({"level": "warn", "title": "讀不到用量，現在不知道有沒有快滿", "todo": err})
    return out
