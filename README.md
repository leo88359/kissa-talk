# Kissa Talk ☕

英文 Free Talk 口說練習 App（個人使用）。完整規格見 `SPEC.md`。

## 目前進度
- [x] 階段 0：專案結構、規格
- [x] 階段 1：核心對話（角色／主題、即時語音、字幕、Hint、中文求救、計時、逐字稿）
- [x] 階段 2：練習報告（英文回饋用英文、日文回饋用日文，難處附中文）
- [x] 階段 3：Review 分頁（閃卡、常犯錯誤、每週總結、程度曲線、單字本）＋ 對話記憶
- [ ] 階段 4：Firebase 雲端同步
- [x] 階段 5：GitHub Pages 上線 → https://leo88359.github.io/kissa-talk/ （Claude 直接推送更新）
- [x] 日文練習模式（切到日文時，整個介面也變日文）
- [ ] 階段 6：APK

## 第一次使用（電腦）
1. **申請免費 Gemini API key**
   - 打開 https://aistudio.google.com/apikey ，用 Google 帳號登入
   - 同意條款 → 按 **Create API key** → 複製
   - 不需要信用卡。注意：免費方案的內容可能被 Google 用來改善產品。
2. **打開 App**：用 **Chrome** 開啟這個資料夾裡的 `index.html`（拖曳到 Chrome，或右鍵 → 開啟檔案 → Chrome）。
3. 下方選 **Settings** → 貼上 key → **Test connection** → 看到 ✓ 後按 **Save**。
4. 回到 **Talk** → **Start a conversation** → 選角色 → **Begin** → 允許麥克風。

> 建議戴耳機，對話會更順（避免 AI 聽到自己的聲音）。

## 手機（Android）
`index.html` 直接放手機上沒辦法使用麥克風，需要 https 網址。
階段 5 會設定 GitHub Pages，屆時用手機 Chrome 開網址 → 選單 → **加到主畫面**。
（想提早在手機上試，可以跟 Claude 說，把 GitHub Pages 提前做。）

## 常見問題
- **連不上／模型錯誤**：Settings → Advanced → Live model 改成 `gemini-3.1-flash-live-preview` 再試。
- **出現 limit reached**：免費額度用完，等一段時間（每日額度在日本時間下午 4～5 點重置）。
- **AI 一直打斷自己**：通常是喇叭聲音被麥克風收進去，請戴耳機。

## 檔案說明
| 檔案 | 用途 |
|---|---|
| `index.html` | App 入口 |
| `css/style.css` | 外觀設計 |
| `js/app.js` | 畫面與對話流程 |
| `js/live.js` | 連接 Gemini Live（即時語音） |
| `js/audio.js` | 麥克風收音與 AI 聲音播放 |
| `js/gemini.js` | Hint（與之後的報告）用的文字 AI |
| `js/review.js` | Review 分頁：閃卡、錯誤整理、每週總結、程度曲線 |
| `js/i18n.js` | 介面文字（英文／日文），跟著練習語言切換 |
| `js/roles.js` | 角色、主題、聲音、AI 指示 |
| `js/store.js` | 資料儲存 |
| `sw.js`, `manifest.webmanifest`, `icons/` | 手機安裝（PWA）用 |
