---
name: promo-queue
description: Nuances 推廣貼文的排程、自動發文與成效追蹤。排程（queue.json，存在 Supabase）記錄排隊中 / 已發布的貼文，依國家（channel）分帳號，GitHub Actions 時間到自動發到 Instagram、Threads、Facebook 粉專、TikTok、YouTube Shorts（小紅書等沒有 API 的平台列成待手動發布），發文後第 3、7 天自動抓成效數字並比較哪種格式 / hook / 劇名比較好，看板在 promo-vids/dashboard.html。當 clip-to-nuance / clip-to-slides / nuance-ladder 做完要排進發文、使用者問「下一篇是什麼」「哪些發過了」「發文狀況」「哪支表現好」「下一支該做哪種」、要改發文順序或時段、要加國家或平台、要重發失敗的貼文，或呼叫 /promo-queue 時使用。
---

# Promo Queue

**排程 `queue.json` 是唯一的紀錄**（存在 Supabase 私人 bucket `promo-private`，不在本機）：哪些貼文已發布、下一篇是什麼都以它為準，回答使用者前先跑 `list`。不要憑記憶說「已經發過了」。

指令都在專案根目錄跑，`Q=.agents/skills/promo-queue/scripts/postq.py`：

| 要做的事 | 指令 |
|---|---|
| 給使用者操作的控制台 | `python3 $Q serve`（開 http://127.0.0.1:8790，被佔用會往後找）：兩個分頁 +「⚙ 設定」。「排程」= 下一篇 + 待辦（待手動、失敗）+ 4 週日曆（虛線是空時段）+ 右邊「做好了、還沒排」；「成效」= 哪種比較好 + 發過的貼文。點開看詳細、改時間 / 文案、立刻發、跳過、刪除 |
| 開新影片資料夾（拿該分類的下一個編號） | `python3 $Q new promo\|news\|demo\|in-app\|wip <topic> --title "中文標題"` → 印出 `promo-vids/<分類>/<編號>-<topic>` |
| 換分類（例如 wip 做完分到 promo） | `python3 $Q move promo-vids/wip/001-so-tired promo` |
| 點名表：依分類列出每支影片的編號與發文狀態 | `python3 $Q roll` |
| 做完一支片段，排進發文 | `python3 $Q add promo-vids/<分類>/<編號>-<topic>` |
| 看排程 | `python3 $Q list` |
| 給使用者看看板（唯讀，手機也能看） | 開 `promo-vids/dashboard.html`（打開時從雲端讀即時資料，每分鐘更新；檔案不見了跑 `python3 $Q dashboard`）。要排程、改日期用上面的控制台 |
| 確認會發什麼、不真的發 | `python3 $Q post-due --dry-run` / `python3 $Q post <id> --dry-run` |
| 手動平台發完了 | `python3 $Q done <id> --platform xiaohongshu [--url …]` |
| 國家 / 帳號組 | `python3 $Q channel`（列出）、`channel add jp --name 日本 --tz Asia/Tokyo --lang ja`、`channel set tw --slots 12:30,20:00 --reel instagram,facebook,xiaohongshu` |
| 跳過某篇 | `python3 $Q skip <id>` |
| 看成效 | `python3 $Q metrics`（`--now` 不管天數立刻抓一次） |
| 重發失敗的平台 | `python3 $Q retry <id> [--platform threads]` |
| 刪掉或改順序後重排時段 | `python3 $Q reschedule` |
| 補做 / 換封面（IG Reels 封面、YouTube 縮圖） | `python3 $Q covers`（排隊中沒封面的全補）、`covers --id <id> --at 3.5`（影片第 3.5 秒）、`--at slide`（改回輪播封面）；控制台詳細頁也能挑一格換 |
| 手機推播提醒（ntfy） | `python3 $Q notify`：第一次會產生私人 topic 存進雲端金鑰並送測試通知；使用者在 ntfy App 訂閱那個 topic |

`<id>` = `<國家>-<分類>-<編號>-<reel|carousel>`，例如 `tw-promo-002-reel`；可以只打結尾，例如 `promo-002-reel`。

## 編號與點名表
- 影片依用途分類，每個分類各自從 `001` 編起，不重複、刪掉也不補號。口頭講「promo #002」就是那一支。
  | 分類 | 放什麼 |
  |---|---|
  | `promo` | 推廣片：影集 / 電影片段做成的單字影片和輪播圖（clip-to-nuance + clip-to-slides） |
  | `news` | 新聞片：熱門新聞的英文片段，同樣走 clip-to-nuance + clip-to-slides；有時效，排程插隊 |
  | `demo` | Demo 片：介紹 App 功能的影片 |
  | `in-app` | App 內功能的操作影片（分享選單、口說測驗…） |
  | `wip` | 還在做、還沒決定分類的（例如 nuance-ladder 的 so-tired）；分好用 `move`，編號會換成新分類的下一號，已排進發文的不能搬 |
- 資料夾：`promo-vids/<分類>/<編號>-<topic>/`。
- 點名表 `promo-vids/index.json`：`category`、`no`、`topic`、`title`（中文標題）、`made`（開資料夾那天）。新影片一律用 `new` 開，換分類用 `move`，不要手動 mkdir、搬資料夾或改編號。
- 看板和控制台上的名稱前面會帶 `promo #002`。

## 控制台與收件匣
- `serve` 在 Mac 上開網頁控制台（`scripts/control_server.py` + `assets/control.html`），讀寫的是雲端同一份 queue，跟 GitHub Actions 同步。
- **「做好了、還沒排」（收件匣）不用另外放資料夾**：自動掃 `promo-vids/<分類>/<編號>-<topic>/`，有成品影片（`*-final.mp4`、`*_final*.mp4`、`final/*.mp4` 取最新）或 `slides/` 但還沒排進目前國家的就會出現；可以直接在網頁寫文案（存回 `caption-reel.txt` / `caption.txt`）、選 hook 句型，選哪天發（預設最近的空時段；也可以直接拖到日曆的空格），按「排進發文」= 跑 `add --at`。「不要了」會把資料夾記在 queue 的 `ignored`。
- 「總覽 → 後台」（`scripts/backend.py`）：Supabase 服務狀態、檔案和資料庫用量（一律跟免費版上限比，70% 黃、90% 紅）、重複照片、24 小時內的錯誤；有警告時每個分頁上方都會出現。控制台沒開也會通知：Supabase pg_cron `backend-check` 每 10 分鐘在資料庫裡檢查，有問題用 ntfy 推到手機（`assets/backend_alerts.sql`，可重複執行；用到 Vault 的 `ntfy_topic`、`public_api_key`、`project_url`，換 topic 要用 `vault.update_secret` 一起改）。緊急的每天提醒一次，其他 3 天一次。改門檻要同時改 `backend.py` 和 SQL。測試：`python3 -m unittest discover -s skills/promo-queue/scripts -p 'test_*.py'`。
- 使用者說「打開控制台」→ 用 run_in_terminal 跑 `python3 skills/promo-queue/scripts/postq.py serve`。使用者自己開：在 Finder 雙擊 `promo-vids/開啟控制台.command`（已經開著就直接打開那一頁）。
- 測試模式（`POSTQ_DIR`）不讀任何帳號金鑰，按「立刻發」不會真的發出去。

## 排進發文（add）

1. 資料夾裡要有：
   - 影片：`*-final.mp4` + 文案 `caption-reel.txt`（沒有時會用 `caption.txt`）
   - 輪播圖：`slides/slide_*.png` + 文案 `caption.txt`
2. 兩個都有就排兩篇（影片、輪播圖），各占一個時段；`--channel jp` 排到別的國家（預設第一個，tw），內容語言要跟那個國家一致；`--only reel|carousel` 只排一種，`--at "2026-11-02 20:00"` 指定時間。
   - 標籤（拿來比成效）：`--hook-reel <句型>`（例如 `劇情懸念`）、`--hook-carousel <句型>`（預設 `英文怎麼說`）、`--show <劇名>`（預設讀 `slides.json`）。格式自動判斷：輪播圖 / Ghost 卡影片 / nuance-ladder。
3. 文案寫法：
   - 第一行是 hook（不給答案），接著列出單字（英文｜中文），一行 CTA「看劇聽到不懂的字，用 Nuances 一鍵存成單字卡 📲」，最後 5–8 個 hashtag。
   - 影片的 hook 跟輪播圖不同句，避免同一個主題連兩天講一樣的話。
   - Threads 上限 500 字、只留第一個 hashtag；YouTube 標題取第一行；這些腳本會自動處理。
4. 範例：`promo-vids/promo/001-modern-family-hot-tub/`（`caption.txt`、`caption-reel.txt`）。

## Threads 票選（問答題）
- 資料夾有 `poll.json`（clip-to-nuance 第 8 步寫的）時，`add` 會多排一篇 `kind: poll`、只發 Threads 的貼文：id 例如 `tw-promo-008-poll`。時間 = 來源影片（沒有就輪播圖）之後第一個空的票選時段（channel 的 `poll_slots`，預設 `18:00`；被別的貼文佔走就往後一天）。
- 發文時（`platforms.threads_poll`）：先發 `media_type=TEXT` + `poll_attachment`（2–4 個選項，每個 25 字內，票選 24 小時），再發第一則留言：`reply_to_id` = 票選、`quote_post_id` = `quote_of` 那篇的 Threads 貼文，內容 `Answer: <答案>` + 解釋。答案那行用 `text_entities` 設劇透遮罩（只遮純英文第一行，因為位置單位不確定）。
- 留言失敗時票選已發出，不會重發，原因寫在狀態的 note，請使用者手動補。引用的那篇還沒發到 Threads 會當成失敗重試。
- 釘選留言：Threads API 沒有這個功能，請使用者手動。發文需要 token 有 `threads_manage_replies`（`connect_threads.py` 已加進 SCOPES）。
- 補票選給已經排好的影片：寫 `poll.json` 後 `postq.py add <資料夾> --only poll`；不要票選用 `--no-poll`。
- 手動單獨發：`python3 skills/promo-queue/scripts/threads_poll.py --quote promo-008-reel --text … -o 選項 … --reply … --reply-spoiler 24 [--dry-run]`。

## 國家（channel）
- 每個國家一組：自己的帳號 token、時區、發文時段（當地時間）、內容語言、影片 / 輪播圖各發哪些平台。存在 queue 的 `channels`，金鑰在雲端 `secrets.json` 的 `channels.<代號>`。
- 第一站是 `tw`（台灣，zh-Hant）。加國家：使用者跑 `setup_wizard.sh` 選新的代號（例如 `hk`、`jp`），精靈會建 channel 並授權那個國家的帳號；同一個 Meta / TikTok / Google App 可以管多國帳號，不用重建。
- 排程、補發間隔、成效評等（中位數）、看板都**依國家分開**；不同國家的數字不互相比。
- TikTok 帳號的地區在註冊時決定，提醒使用者用當地門號或當地網路註冊。

## 平台
| 平台 | 方式 | 影片 | 輪播圖 |
|---|---|---|---|
| Instagram | API（走 Facebook 登入：IG 要連到同國家的 FB 粉專，用粉專權杖，不會過期；`secrets` 裡 `via: facebook`） | Reels | 輪播 |
| Threads | API | 影片 | 輪播 |
| Facebook 粉專 | API | Reels（90 秒內、30 篇 / 24 小時） | 改發 9:16 輪播影片（FB 多圖會排成拼貼，不能滑） |
| TikTok | API | 影片 | 改發 9:16 輪播影片（API 圖文要驗證網域） |
| YouTube | API | Shorts | 只發影片，輪播不發 |
| 小紅書 | 手動 | ✓ | 3:4 圖（標題 20 字內，看板會給建議標題） |
| 抖音、LINE VOOM | 手動 | ✓ | 9:16 圖 |
| X | 手動 | ✓ | 4:5 前 4 張（一篇最多 4 張）；文案自動縮到 280（中文算 2） |
| Dcard、Naver Blog | 手動 | ✓ | 4:5 圖 |
| Bilibili | 手動 | ✓ | 輪播影片 |

- 哪個平台用哪個版本寫在 `postq.py` 的 `VARIANT`；版本來自 clip-to-slides 的輸出，`add` 時全部一起上傳。缺版本（舊資料夾沒有 3:4 / 9:16 / 輪播影片）的平台會略過並註明，重跑 clip-to-slides 再 `retry`。
- 輪播圖改發影片的平台，狀態裡會記 `as: reel`，成效照影片算，但跟「影片」那類貼文分開比。

- 手動平台（`platforms.py` 的 `MANUAL`）：時間到時狀態變「待手動」（不擋後面的排程），看板最上方「待手動發布」列出素材連結、可直接複製的文案和 `done` 指令。使用者說發好了，就幫他跑 `done`。
  - 有 API 的平台也能整個國家改手動：`channel set tw --manual tiktok,youtube`（App 還沒過審核、API 發的會被隱藏時用）；`--manual ""` 改回自動。
  - Facebook、TikTok 走 Buffer API（金鑰用 `connect_buffer.py` 存到 channel 的 `buffer`，一年要換一次）：Meta App 沒有公司登記無法上線，App 直發的貼文外人看不到；TikTok 工具也不符合審核用途。金鑰拿掉就回到各平台自己的 API。
  - TikTok 設成手動時，時間到會把影片送進 TikTok App 收件匣，使用者點通知、貼文案、按發布（API 不能帶影片文案）。待處理的上傳 24 小時最多 5 支；排定時間已過的用 `draft <id>` 補送。我們的發文工具只發自家帳號，不符合 TikTok 的審核用途，所以不送審。
  - 自動發的平台也會推播結果：發成功一則（附各平台貼文連結）、失敗每次重試都推一則（附錯誤開頭）；同一次有平台變「待手動」就併在下面那則狀態裡。GitHub 整次沒跑就不會有任何推播。
  - 變成「待手動」時會推播到手機（ntfy，topic 在金鑰 `ntfy.topic`）：一次兩則：一則只有文案（長按複製），一則是每個平台的狀態（已自動發 / 等你手動 / 失敗 / 略過）、該做的步驟和下一篇；點通知打開影片 / 圖片，另有「封面圖」按鈕。
- 封面：`add` 時自動做 9:16 封面傳上雲端（`cover`）——影片資料夾有手做的 `cover/cover.png` 最優先，再來是 `slides-9x16/` 輪播封面那張，都沒有就截影片第 1 秒（`cover_at` 可改）。發 IG Reels 時當 `cover_url`、發 YouTube 時設成縮圖（頻道要做過電話驗證，失敗只記在 note）。
- 加平台到某國：`channel set <代號> --reel …,… --carousel …,…`（完整清單，會覆蓋）。

## 自動發文怎麼運作
- **全部在雲端，Mac 關機也會發**：
  - `add` 時（在 Mac 上）就把影片 / 圖片 / 縮圖傳到 Supabase 公開 bucket `promo-media`，文案也存進排程，之後不需要本機檔案。
  - **準時觸發**：每次存 queue 時把下一篇的時間寫進 Supabase 表 `promo_trigger`；Supabase pg_cron 每分鐘檢查，時間到就用 Vault 裡的 `promo_github_token`（只有這個 repo 的 Actions 讀寫權限）叫 GitHub 跑 workflow，通常 1 分鐘內開始。設定在 `assets/exact_trigger.sql`（使用者在 SQL Editor 貼過了；這個 Supabase 是 App 正式資料庫，不要用 `db push`）。`promo_trigger.last_status` 可以看上次有沒有叫成功。
  - GitHub Actions（`.github/workflows/promo-queue.yml`）每小時第 3 分跑 `post-due`（備援：重試失敗的平台、抓成效）：讀 Supabase 的 queue 和金鑰 → 發文 → 抓成效 → 寫回 → 更新看板資料 `promo-media/state/view.json`。
  - 只有 `main` 分支上的 workflow 會被排程執行；repo secrets 要有 `SUPABASE_URL`、`SUPABASE_SERVICE_KEY`。
  - 手動觸發：GitHub → Actions → promo-queue → Run workflow（或 `gh workflow run promo-queue.yml`）。
- GitHub 排程可能延遲；錯過的時段一次只補一篇，兩篇至少隔 `min_gap_hours`（預設 6 小時），後面的自動往後順延。
- 時段、間隔、每種貼文發哪些平台都在 `queue.json` 的 `settings`（`slots`、`min_gap_hours`、`platforms`）。改完跑 `reschedule`。
- 平台對應（新國家的預設）：
  - 預設：影片 → IG、Threads、Facebook、TikTok、YouTube；輪播圖 → IG、Threads、Facebook（台灣目前影片和輪播都不直發 Facebook，改用 IG 自動分享、輪播不發 YouTube；每國可改，見上面「平台」）
- IG / Threads 直接用公開網址（PNG 上傳時自動轉 JPEG），網址記在該篇的 `public_urls`；TikTok / YouTube 發文時從公開網址下載再上傳。
- 每個平台各自記狀態：`queued` → `posted`（記 `url`）/ `skipped`（未設定或不支援，記 `note`）/ 失敗會重試，3 次後變 `failed`（記 `error`）。
- 日誌：雲端執行的紀錄在 GitHub Actions 的執行紀錄（`gh run list --workflow promo-queue.yml`、`gh run view <id> --log`）；本機跑的指令寫在 `promo-vids/.postq.log`。

## 成效追蹤
- `post-due` 每次跑都會順便抓到期的快照：發文後**第 3 天**、**第 7 天**各一次（IG 數字最多延遲 48 小時，所以不早抓），存在每個平台的 `metrics.d3` / `metrics.d7`；第 7 天的為準。
- 拿得到的數字：
  - IG Reels：reach、views、saved、shares、平均觀看秒數、前 3 秒滑走率
  - IG 輪播：reach、views、saved、shares、follows、profile_visits
  - Threads：views、reposts、quotes、shares
  - TikTok：views、likes、comments、shares（僅自己可見的影片可能拿不到）
  - YouTube：views、平均看完百分比、shares、新增訂閱
  - Facebook：Reels 播放數、平均觀看秒數、按讚、留言；多圖貼文的分享、按讚、留言、點擊（FB 的 Reels 互動不在 insights 裡，分享數可能拿不到）
- 三個分數（`scores()`）：
  - `hook` 開頭留人（0–1）：IG 用 1 − 滑走率，或平均觀看秒數 ÷ 片長；YouTube 用平均看完百分比。
  - `keep` 收藏分享（每千觸及）：**主要指標**。
  - `follow` 轉追蹤（每千觸及）：IG 輪播的 follows、YouTube 的新增訂閱。
- 評等：keep 跟**同國家同平台同類型**其他貼文的中位數比，≥1.5 倍 🔥、≤0.67 倍「冷」，其他「普通」；不滿 3 篇可比時顯示「累積中」。不同平台不直接比數字。
- 看板「哪種比較好」：依格式 / hook 句型 / 劇名算平均倍數。使用者問「下一支該做哪種」時，用這裡的結果回答，並說明篇數（篇數少就說還不準）。
- 下載數：API 算不到單篇。建議在每個平台的個人檔案放不同的 App Store 活動連結（`ct=ig`、`ct=threads`…）和 Google Play 帶來源參數的連結，在 App Store Connect / Play Console 看各平台帶來的下載量。

## 金鑰與設定（使用者自己做）
- 金鑰：平台金鑰在 Supabase `promo-private/secrets.json`（雲端會自己輪替 token）；Supabase 金鑰在本機 `~/.config/nuances-promo/secrets.json` 和 GitHub repo secrets。都不進 git，**不要讀出來或貼到對話裡**。
- 第一次或要補某個平台：請使用者在終端機跑
  ```bash
  bash skills/promo-queue/scripts/setup_wizard.sh
  ```
  精靈一次設定一個國家：帶他建 Meta App（IG + Threads + Facebook 粉專）、TikTok App、Google Cloud 專案，做 OAuth，最後把金鑰傳到雲端、設定 GitHub secrets。在專案根目錄跑，需要 `gh` 已登入。每個平台都能先跳過。
- IG + FB 粉專用**系統用戶**（2026-11-01 起，tw）：個人帳號「Nuances App」被 Meta 擋 API 發文（`Cannot call API for app … on behalf of user …`），改用商業帳號「Nuances 英文單字卡」裡的系統用戶 `promo-poster` 產生的永久權杖。換權杖：商業設定 → 系統用戶 → 產生權杖（App 選 Nuances Poster、期限永不、勾 pages_show_list / pages_read_engagement / pages_manage_posts / read_insights / instagram_basic / instagram_content_publish / instagram_manage_insights / business_management）→ 請使用者跑 `python3 skills/promo-queue/scripts/connect_meta_system.py` 貼上。Threads 不支援系統用戶。
- 只補 Threads：`python3 skills/promo-queue/scripts/connect_threads.py [--channel tw]`（讀精靈存的 App 編號，授權完自動傳上雲端）。Threads 後台的回呼、解除安裝、刪除三個網址都要填同一個才存得起來，漏填授權時會說回呼網址不對。回呼網址那格存不進去時，改用同一頁最下面「用戶權杖產生器」產生權杖，跑 `connect_threads.py --token` 貼上。
- 平台限制（審核過才會公開）：
  - TikTok App 沒通過審核前，影片只有自己看得到（dashboard 會標「僅自己可見」）。
  - YouTube：未驗證的 API 專案也能公開上傳（Google 2026-11-02 取消限制）；稽核只有要超過預設配額才需要。
  - IG / Threads 用開發模式的 App 發到自己的帳號，不用送審。
- IG / Threads token 60 天過期，`post-due` 會在剩不到 20 天時自動換新；TikTok / YouTube 用 refresh token。哪個平台開始一直失敗（`error` 裡有 401 / token），請使用者重跑精靈的那一步。

## Skill 檔案
- `scripts/postq.py`：排程 CLI、發文流程、雲端讀寫、看板產生、`push-secrets`（把本機金鑰傳上雲端）。
- `scripts/platforms.py`：各平台 API adapter、Supabase 上傳、token 換新。
- `scripts/setup_wizard.sh`：金鑰設定精靈（10 步）。
- 測試不想動到真的 queue：設 `POSTQ_DIR=<別的資料夾>` 會切成本機模式（不碰雲端），queue / 看板 / 日誌都寫到那裡。
- `.github/workflows/promo-queue.yml`：雲端排程。
