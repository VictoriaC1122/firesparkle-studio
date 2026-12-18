// The iPhone guide has public help pages, independent of the released-app catalog.
const root = '/app/maple-archive/';
const icon = root + 'fox.png';
const name = '楓之谷秘笈';

export function mapleRow(kind, arrow) {
  const label = kind === 'privacy' ? '隱私權政策 / Privacy' : '使用支援 / Support';
  return `<a class="resource-row glass" href="${root}${kind}/"><img class="app-icon" src="${icon}" alt="" width="48" height="48" loading="lazy"><span class="row-text"><strong>${name}</strong><small>iPhone · ${label}</small></span>${arrow()}</a>`;
}

export function maplePage(kind, email) {
  const privacy = kind === 'privacy';
  const heading = privacy ? '隱私權政策 / Privacy Policy' : '支援與聯絡 / Support';
  const contact = `<a href="mailto:${email}">${email}</a>`;
  const notice = `<p>本 App 由花火工作室獨立製作，與《楓之谷》及 Artale 的開發商和營運商無隸屬或贊助關係。</p>`;
  const zh = privacy ? `
    <p>適用於 iPhone 版 1.0，更新於 2026 年 12 月 19 日。</p>
    <p>使用楓之谷秘笈不需要註冊。花火工作室不會透過這款 App 收集、出售或分享你的資料。App 不含廣告、第三方分析工具或追蹤功能。</p>
    <h2>哪些資料留在手機裡？</h2>
    <p>攻略、路線規劃、搜尋與問答都能離線使用。搜尋字詞不會送到伺服器。為了讓你下次接著使用，App 會在裝置上保存閱讀紀錄、書籤、筆記、答題結果、字級、路線起終點、攻略等級和清單進度。系統備份依你的裝置設定處理。</p>
    <h2>如何刪除資料？</h2>
    <p>在文章裡再點一次書籤即可取消收藏。清空筆記後儲存，即可刪除該則筆記。再次點選攻略步驟可取消勾選，點「清除」可移除等級。</p>
    <p>到「手帳」點右上角的齒輪，選「清除本機資料」並確認，即可清除上述資料。刪除 App 也會移除這台裝置上的 App 資料。</p>
    <h2>外部網站與來信</h2>
    <p>點選文章出處或支援連結時，瀏覽器會向該網站發出連線請求。各站可能取得 IP 位址或使用 Cookie，請參閱各站政策。網頁版的帳號與投稿服務另有政策，與這款離線 App 分開。</p>
    <p>若你主動來信，花火工作室只在回覆和追蹤問題所需期間保留信箱與信件內容。如需查閱、更正或刪除來信，請寄信至 ${contact}。請勿附上密碼、付款資訊或私人筆記。</p>` : `
    <h2>聯絡花火工作室</h2>
    <p>使用問題、內容更正、隱私請求或權利疑義，請寄至 ${contact}。回報操作問題請附 iPhone 機型、iOS 版本、App 版本及發生步驟。回報內容問題請附篇名與遊戲版本。請勿提供密碼或私人筆記。</p>
    <h2>路線跟遊戲裡不同？</h2>
    <p>「攻略」採用國際經典版 2026 年 10 月 29 日的出口資料，依換圖次數計算。點選「交換起終點」會重算回程。船班、道具、任務門檻和後續改版都可能影響通行。回報時請附起點、終點與行進方向。</p>
    <h2>怎麼接著解任務？</h2>
    <p>切到「Artale 攻略」，輸入等級，進入任務後點選已完成的步驟。再點一次可取消。想找舊版瑪雅的材料單，可在「查找」輸入瑪雅。</p>
    <h2>收藏、筆記和錯題在哪裡？</h2>
    <p>打開「手帳」切換收藏、筆記和最近讀過的文章。「問答」下方有錯題複習，答對就會從清單中移除。這些資料只存在裝置上，沒有與網頁帳號同步。刪除 App 前，請先複製想保留的筆記。</p>
    <h2>出處連結打不開？</h2>
    <p>文章、攻略和問答可離線使用，開啟外部出處需要網路。若網址已失效，請把篇名寄給我們。</p>
    ${notice}<p>遊戲帳號和儲值問題請聯絡遊戲營運商。</p>`;
  const en = privacy ? `
    <h2>iPhone privacy policy</h2>
    <p>Version 1.0, updated December 19, 2026. No sign-in is required. FireSparkle.Studio does not collect, sell or share personal data through this app. There are no ads, trackers or third-party analytics.</p>
    <p>Search, route planning, reading and quizzes work offline. Search terms stay on the device. Reading history, bookmarks, notes, quiz results, text size, route endpoints, level and checklist progress are stored locally. Device backups depend on your system settings.</p>
    <p>Tap a bookmark or completed step again to undo it, save a blank note to delete it, or clear the level field. To erase local data, tap the gear in 手帳, choose 清除本機資料 and confirm. Deleting the app also removes its local data.</p>
    <p>Links you open may expose your IP address to external sites that use their own cookies and policies. Accounts and submissions on the separate website are outside this app. If you contact us, we retain your address and message only as needed to respond and follow up. For access, corrections or deletion, contact ${contact}.</p>` : `
    <h2>iPhone support</h2>
    <p>For help, corrections, privacy requests or rights concerns, email ${contact}. Include the article and game version, or your iPhone model, iOS version, app version and steps to reproduce the issue. Omit personal data.</p>
    <p>The route planner uses the October 29, 2026 Classic World snapshot. It counts map transitions and excludes transport, item and quest requirements. Select Artale 攻略 for level filters and checklists. Notes, bookmarks and progress stay on your device. Back up notes before deleting the app. Sources require internet access.</p>
    <p>This independent player guide is not affiliated with or sponsored by the game publishers. Contact the game operator for account or billing issues.</p>`;
  return {
    path: root+kind+'/',
    title: name+'｜'+heading+'｜花火工作室 FireSparkle.Studio',
    description: privacy ? '楓之谷秘笈 iPhone 版的裝置資料、刪除、外部連結及聯絡方式。' : '楓之谷秘笈 iPhone 版的路線查詢、清單、手帳與支援。',
    content: `<div class="wrap reading-wrap"><header class="page-heading"><img class="app-icon page-app-icon" src="${icon}" alt="" width="72" height="72"><p class="eyebrow">FireSparkle.Studio · iPhone</p><h1>${name}<br>${heading}</h1></header>
      <nav class="support-links glass" aria-label="楓之谷秘笈"><a href="${root}privacy/">隱私權政策 / Privacy</a><a href="${root}support/">支援 / Support</a><a href="#english" lang="en">English</a></nav>
      <article class="policy-body" lang="zh-Hant">${zh}</article><article id="english" class="policy-body" lang="en">${en}</article>
      <p><a href="/website-privacy/">官網隱私說明 / Website privacy</a></p></div>`,
  };
}
