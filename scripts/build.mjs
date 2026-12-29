import { maplePage, mapleRow } from '../src/maple-archive.mjs';
import { renderSteamRelease } from '../src/steam.mjs';
import { renderLarryPrivacy } from '../src/larry-legal.mjs';
import { renderCompassPage } from '../src/adhd-compass.mjs';
// 花火工作室 FireSparkle.Studio 官網 — 靜態網站產生器
// 執行：node scripts/build.mjs
// 讀取 src/content.mjs、data/apple-catalog.json、data/site-media.json、data/guides/（含 details/ 的詳細介紹）、data/privacy-sources/manifest.json，
// 產出 public/ 底下的首頁、各作品頁（介紹、主要功能、畫面、使用方式、更多用法與小提醒）與隱私頁、指南總覽、隱私中心、支援頁、網站隱私說明、404、sitemap。
// 介面文字使用本站 50 種語言檔；作品的詳細介紹與操作說明為繁體中文／英文雙語，隱私正文保留既有來源語言。
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { renderLuxuryLegal, renderLuxurySupport } from '../src/luxury-guide-legal.mjs';
import { renderHome } from '../src/home.mjs';
import { renderGuide, guideCopy } from '../src/guides.mjs';
import { loadDetails, renderAbout, renderStepDetail, renderMore } from '../src/details.mjs';
import { renderShots, renderPhone, renderShot, mediaFor, stepImageIndex, isLandscape } from '../src/showcase.mjs';
import { prepareI18n } from '../src/i18n-build.mjs';
import { site, order, categoryEn, genreEn, apps as appInfo } from '../src/content.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFile(resolve(root, path), 'utf8');
const localized = await prepareI18n(root);
const { L, T, id: messageId } = localized;
// 更新樣式時產生新資源網址，讓既有訪客直接取得新版。
const hash = async (...files) => { const h = createHash('sha256'); for (const f of files) h.update(await readFile(resolve(root, f))); return h.digest('hex').slice(0, 12); };
const assetVersion = await hash('public/style.css', 'public/fonts/fonts.css', 'public/site.js', 'public/gallery.js', 'public/gallery.css');
const homeVersion = await hash('public/home.css', 'public/steam-gallery.js');
const guideVersion = await hash('public/guides.css');
const brandVersion = await hash('data/brand/firesparkle-logo-original.png', 'public/assets/brand/og-image.png');
const brandAsset = path => `${path}?v=${brandVersion}`;
const catalog = JSON.parse(await read('data/apple-catalog.json'));
const steamGallery = JSON.parse(await read('data/steam-story-gallery-2026-11-21.json'));
const policies = JSON.parse(await read('data/privacy-sources/manifest.json')).apps;
const androidPolicies = JSON.parse(await read('data/android-privacy.json'));
const androidTerms = JSON.parse(await read('data/android-terms.json'));
const media = JSON.parse(await read('data/site-media.json'));
const guideEntries = { games: JSON.parse(await read('data/guides/games.json')), apps: JSON.parse(await read('data/guides/apps.json')) };
const { email } = site;
// 部署在子路徑時（GitHub 專案頁 /repo-name/）設定 BASE_PATH；自訂網域留空。
const base = (process.env.BASE_PATH || '').trim().replace(/\/+$/, '');
// SITE_URL 是含部署子路徑的完整網址；未設定時沿用正式網域。
const siteURL = (process.env.SITE_URL?.trim() || site.url).replace(/\/+$/, '');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function androidBlockFor(slug) {
  const policy = androidPolicies[slug];
  if (!policy) return '';
  const paragraphs = text => text.split('\n').filter(line => line.trim()).map(line => `<p>${esc(line)}</p>`).join('');
  const gardenLinks = slug === 'perfect-pig' ? '<nav class="support-links glass"><a href="/app/perfect-pig/delete-account/">園地帳號與資料刪除 / Account and data deletion</a><a href="/app/perfect-pig/community/">園地社群規範 / Community rules</a></nav>' : '';
  return `<section class="policy-body" id="android" lang="zh-Hant"><h2>Android 版隱私政策 · Google Play</h2>${gardenLinks}${paragraphs(policy.zh)}<details lang="en"><summary>English — Android privacy policy</summary>${paragraphs(policy.en)}</details></section><h2>iOS 版既有隱私政策</h2>`;
}
function androidTermsFor(slug) {
  const terms = androidTerms[slug];
  if (!terms) return '';
  const paragraphs = text => text.split('\n').filter(line => line.trim()).map(line => `<p>${esc(line)}</p>`).join('');
  return `<section class="policy-body" id="android" lang="zh-Hant"><h2>Android 使用說明 · Google Play</h2>${paragraphs(terms.zh)}<details lang="en"><summary>English — Android use information</summary>${paragraphs(terms.en)}</details></section>`;
}
const pad = (n) => String(n).padStart(2, '0');

// --------------------------------------------------------------------------
// 作品資料
// --------------------------------------------------------------------------
const apps = catalog.apps
  .filter((a) => appInfo[a.slug])
  .sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug))
  .map((a) => ({ ...a, ...appInfo[a.slug], policy: policies[String(a.trackId)] }));
const bySlug = Object.fromEntries(apps.map((a) => [a.slug, a]));
const appURL = (a) => `/app/${a.slug}/`;
const policyURL = (a) => `${appURL(a)}privacy/`;
const supportURL = (a) => `${appURL(a)}support/`;
// 作品主色：只用於作品頁、隱私頁與支援頁的細線和小標記（src/content.mjs 的 accent）
const appTheme = (a) => {
  if (!a.accent?.every((c) => /^#[0-9a-f]{6}$/i.test(c))) throw new Error(`Missing accent colours: ${a.slug}`);
  return ` style="--app-accent:${a.accent[0]};--app-accent-dark:${a.accent[1]}"`;
};
const pageIcon = (a) => `<img class="app-icon page-app-icon" src="${a.iconPath}" alt="" width="72" height="72">`;
const mailto = (subject = 'FireSparkle.Studio｜聯絡') => `mailto:${email}?subject=${encodeURIComponent(subject)}`;
const catL = (c) => L(c, categoryEn[c] || c);
const isGameApp = (a) => a.genres.includes('遊戲');
for (const a of apps) mediaFor(media, a.slug); // 每款作品都需要官方截圖與尺寸

// --------------------------------------------------------------------------
// 共用版型
// --------------------------------------------------------------------------
const arrow = (c = '→') => `<svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${c === '↗' ? 'M7 17 17 7M8 7h9v9' : c === '↓' ? 'M12 5v14m-6-6 6 6 6-6' : 'M5 12h14m-6-6 6 6-6 6'}"/></svg>`;
const socialLink = (kind, cls = '') => `<a class="social-link${cls ? ` ${cls}` : ''}" href="${site.social[kind]}" rel="me noopener"><span class="social-at" aria-hidden="true">@</span>${kind === 'instagram' ? 'Instagram' : 'Threads'}<small>${site.social.handle}</small></a>`;
const brand = (cls = '') => `<a class="brand ${cls}" href="/" aria-label="花火工作室 FireSparkle.Studio"><img class="brand-mark" src="${brandAsset('/assets/brand/firesparkle-mark-112.png')}" alt="" width="40" height="40"><span class="brand-text"><span class="brand-cjk" lang="zh-Hant">花火工作室</span><span class="brand-latin">FireSparkle<i>.</i>Studio</span></span></a>`;
const header = `<a class="skip-link" href="#main">${L('跳到主要內容', 'Skip to content')}</a><header class="site-header"><div class="wrap header-inner">${brand()}<nav class="site-nav" aria-label="網站導覽" data-i18n-label="${messageId('Works')}"><a class="nav-steam" href="/#steam" data-nav-key="steam" dir="ltr">Steam</a><a href="/#apps">${T('All works')}</a><a href="/#games">${T('Games')}</a><a href="/guides/apps/" data-nav-key="app-guides">${T('How to use')}</a><a href="/#studio">${L('工作室', 'Studio')}</a><a href="/support/">${L('支援', 'Support')}</a></nav><div class="header-tools">${socialLink('instagram')}${socialLink('threads')}${localized.button}</div></div></header>`;
const footer = `<footer class="site-footer"><div class="wrap footer-grid"><div class="footer-brand">${brand()}<p class="footer-tagline">${T('Founded in 2026, FireSparkle.Studio is an independent studio making iOS apps, indie games and practical tools.')}</p><div class="footer-social">${socialLink('instagram')}${socialLink('threads')}</div></div><nav class="footer-col" aria-label="作品" data-i18n-label="${messageId('Works')}"><p class="footer-title">${T('Works')}</p><a href="/#apps">${T('All works')}</a><a href="/#games">${L('遊戲作品', 'Games')}</a><a href="/guides/apps/">${L(guideCopy.apps.zh, guideCopy.apps.en)}</a><a href="/guides/games/">${L(guideCopy.games.zh, guideCopy.games.en)}</a><a href="${site.steam.storeUrl}">${T('Available now on Steam')}</a></nav><nav class="footer-col" aria-label="資訊" data-i18n-label="${messageId('Information')}"><p class="footer-title">${T('Information')}</p><a href="/#studio">${L('關於花火工作室', 'About FireSparkle')}</a><a href="/support/">${L('支援與聯絡', 'Support & contact')}</a><a href="/privacy/">${L('作品隱私政策', 'Product privacy')}</a><a href="/website-privacy/">${L('網站隱私說明', 'Website privacy')}</a></nav><div class="footer-col"><p class="footer-title">${T('Contact')}</p><a href="${mailto()}">${email}</a><a href="${site.social.instagram}" rel="me noopener">Instagram · @${site.social.handle}</a><a href="${site.social.threads}" rel="me noopener">Threads · @${site.social.handle}</a></div></div><div class="wrap footer-bottom"><span>${esc(site.copyright)}</span><span>${T('Independent app & game studio')}</span></div></footer>`;

function page({ path, title, description, content, bodyClass = '', navGroup = '', extraHead = '', image = brandAsset('/assets/brand/og-image.png'), imageSize = [1200, 630], imageAlt = '花火工作室 FireSparkle.Studio' }) {
  const canonical = `${siteURL}${path}`;
  const i18nConfig = JSON.stringify({ ...localized.config, base }).replace(/</g, '\\u003c');
  const html = `<!doctype html><html lang="zh-Hant" dir="ltr" data-script="cjk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${canonical}"><meta name="color-scheme" content="light dark"><meta name="theme-color" media="(prefers-color-scheme: light)" content="#f7f5f0"><meta name="theme-color" media="(prefers-color-scheme: dark)" content="#17161b"><meta property="og:type" content="website"><meta property="og:url" content="${canonical}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:site_name" content="花火工作室 FireSparkle.Studio"><meta property="og:image" content="${siteURL}${image}"><meta property="og:image:width" content="${imageSize[0]}"><meta property="og:image:height" content="${imageSize[1]}"><meta property="og:image:alt" content="${esc(imageAlt)}"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="${brandAsset('/favicon.png')}" type="image/png" sizes="64x64"><link rel="icon" href="${brandAsset('/favicon-32.png')}" type="image/png" sizes="32x32"><link rel="apple-touch-icon" href="${brandAsset('/apple-touch-icon.png')}"><link rel="stylesheet" href="/fonts/fonts.css?v=${assetVersion}"><link rel="stylesheet" href="/style.css?v=${assetVersion}"><script src="/i18n.js?v=${localized.version}" defer></script><script src="/site.js?v=${assetVersion}" defer></script>${extraHead}<link rel="stylesheet" href="/i18n.css?v=${localized.version}"><script id="i18n-config" type="application/json">${i18nConfig}</script></head><body class="${bodyClass}"${navGroup ? ` data-nav="${navGroup}"` : ''}>${header}<main id="main">${content}</main>${footer}${localized.dialog}</body></html>`;
  // 站內絕對路徑（href="/..."、src="/..."）加上 BASE_PATH 前綴
  return base ? html.replace(/\b(href|src)="\/(?!\/)/g, `$1="${base}/`) : html;
}
async function save(path, content) {
  const file = resolve(root, 'public', path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content);
}
const breadcrumb = (label, parent = '') => `<nav class="breadcrumb" aria-label="首頁" data-i18n-label="${messageId('Home')}"><a href="/">${L('首頁', 'Home')}</a><span class="sep" aria-hidden="true">/</span>${parent}<span aria-current="page">${label}</span></nav>`;
const crumbLink = (href, label) => `<a href="${href}">${label}</a><span class="sep" aria-hidden="true">/</span>`;
const galleryHead = `<link rel="stylesheet" href="/gallery.css?v=${assetVersion}"><script src="/gallery.js?v=${assetVersion}" defer></script>`;

// --------------------------------------------------------------------------
// 首頁
// --------------------------------------------------------------------------
const home = renderHome({ site, apps, media, gallery: steamGallery, L, T, messageId, esc, appURL, catL, mailto, email, arrow, brandAsset, socialLink });
const orgLd = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Organization', name: 'FireSparkle.Studio', alternateName: '花火工作室', url: siteURL, logo: `${siteURL}${brandAsset('/assets/brand/icon-512.png')}`, email, foundingDate: String(site.founded), slogan: site.tagline, sameAs: [site.social.instagram, site.social.threads] })}</script>`;
await save('index.html', page({ path: '/', title: '賴瑞的調酒研究室 Steam 已上架｜花火工作室 FireSparkle.Studio', description: '《賴瑞的調酒研究室》Steam 已正式上架。走進酒吧，以對話選擇推進戀愛故事與不同分支。支援 Windows、macOS、Linux，可直接前往 Steam 購買、加入願望清單，或寄信索取試玩碼。探索花火工作室的其他 iOS App 與遊戲。', content: home, bodyClass: 'is-home', image: site.steam.heroImage, imageSize: [920, 430], imageAlt: '賴瑞的調酒研究室 Steam 官方主視覺｜花火工作室', extraHead: `<link rel="stylesheet" href="/home.css?v=${homeVersion}">${galleryHead}<script src="/steam-gallery.js?v=${homeVersion}" defer></script>${orgLd}` }));

// --------------------------------------------------------------------------
// 指南總覽（遊戲玩法、App 使用指南）：沿用全站 50 種語言
// --------------------------------------------------------------------------
for (const kind of ['games', 'apps']) {
  const copy = guideCopy[kind];
  await save(`guides/${kind}/index.html`, page({
    path: `/guides/${kind}/`, title: `${copy.zh}｜花火工作室 FireSparkle.Studio`, description: copy.introZh,
    content: renderGuide({ kind, apps, entries: guideEntries[kind], media, L, T, messageId, esc, appURL, arrow, catL }),
    bodyClass: 'is-guide', navGroup: 'app-guides',
    extraHead: `<link rel="stylesheet" href="/guides.css?v=${guideVersion}">${galleryHead}`,
  }));
}

// --------------------------------------------------------------------------
// 作品頁（介紹、畫面、使用方式）、隱私頁
// --------------------------------------------------------------------------
const contactBox = (a) => `<aside class="contact-box glass reveal"><p class="eyebrow">${T('Email')}</p><h2>${L('使用支援', 'Product support')}</h2><p>${L('來信時請告訴我們作品名稱、使用平台、裝置與系統版本，以及遇到的狀況。', 'When you write, tell us the app or game name, your platform, device and operating system version, and what happened.')}</p><a class="button" href="${mailto(a ? `${a.nameZhHant}｜使用支援 Support` : 'FireSparkle.Studio｜使用支援 Support')}">${L('寄信聯絡', 'Email us')} ${arrow('↗')}</a><a class="email-link" href="${mailto()}">${email}</a></aside>`;
const isWebsiteOnly = (a) => a.slug !== 'larry-cocktail' && a.policy.policyStatus === 'website_only_privacy';
const appRows = (kind, list = apps) => list.map((a) => `<a class="resource-row glass" href="${kind === 'privacy' ? policyURL(a) : appURL(a)}"><img class="app-icon" src="${a.iconPath}" alt="" width="48" height="48" loading="lazy"><span class="row-text"><strong>${L(esc(a.nameZhHant), esc(a.en))}</strong><small>${kind === 'privacy' ? (isWebsiteOnly(a) ? L('現有隱私資訊與聯絡方式', 'Existing privacy information') : L('App 隱私權政策', 'App privacy policy')) : catL(a.category)}</small></span>${arrow()}</a>`).join('');

const policyTitles = new Set(['我們收集的資訊', '資訊的使用', '第三方服務', '兒童隱私', '本政策的變更', '我們收集哪些資料', '行情資料與網路連線', '保存在裝置上的資料', 'Pro 訂閱與 Apple', '通知', '資料分享、廣告與追蹤', '寄信聯絡與瀏覽本網站', '你如何控制資料', '服務與投資聲明', '政策更新', '聯絡我們', '政策摘要', 'App 儲存哪些資料', '無追蹤或分析 SDK', 'Apple 服務與選用權限', '匯出、分享與系統備份', '你的控制權與資料保留', '客服信件與本網站', '政策更新與聯繫']);
const numericHeading = /^(?:\d{1,2}[.、．]\s*|第[一二三四五六七八九十]+[條節])/;
const oldEmails = /victoriache+ng1122@gmail\.com/g;

for (const [i, a] of apps.entries()) {
  const others = [1, 2, 3].map((k) => apps[(i + k) % apps.length]);
  const minOS = a.minimumOsVersion;
  const isGame = isGameApp(a);
  const item = mediaFor(media, a.slug);
  const entry = guideEntries[isGame ? 'games' : 'apps'][a.slug];
  if (!entry?.steps?.length) throw new Error(`Missing usage steps: ${a.slug}`);
  const detail = await loadDetails(root, a.slug, entry.steps.length);
  const landscape = isLandscape(item.imageDimensions[0]);
  // 主視覺：直式截圖取前兩張交錯擺放；橫式（iPad）截圖只放一張
  const heroShots = (landscape ? [0] : [0, Math.min(1, item.images.length - 1)]).map((n, k) => renderPhone({ app: a, media, index: n, esc, messageId, eager: k === 0 })).join('');
  const steps = entry.steps.map((step, n) => `<li class="step glass reveal" style="animation-delay:${n * 80}ms"><span class="step-no" aria-hidden="true">${pad(n + 1)}</span>${renderShot({ app: a, media, index: stepImageIndex(entry, n, item.images.length), esc, messageId, className: 'step-shot' })}<div class="step-text"><p class="step-lead">${L(esc(step.zh), esc(step.en))}</p>${renderStepDetail({ detail, index: n, esc })}</div></li>`).join('');
  const spec = `<dl class="spec-list glass reveal"><div><dt>${T('Version')}</dt><dd dir="ltr">${a.googlePlay ? 'iOS · ' : ''}${esc(a.version)}${a.googlePlay ? `<br>Android · ${esc(a.googlePlay.version)}` : ''}</dd></div><div><dt>${L('類別', 'Category')}</dt><dd>${L(esc(a.genres.join(' · ')), esc(a.genres.map((g) => genreEn[g] || g).join(' · ')))}</dd></div><div><dt>${L('系統需求', 'Requires')}</dt><dd>${L(`iOS ${esc(minOS)} 或以上`, `iOS ${esc(minOS)} or later`)}${a.googlePlay ? `<br><bdi dir="ltr">Android ${esc(a.googlePlay.minimumOsVersion)}+</bdi>` : ''}</dd></div><div><dt>${L('年齡分級', 'Age rating')}</dt><dd>${esc(a.contentRating)}</dd></div><div><dt>${L('開發者', 'Developer')}</dt><dd>${esc(a.artistName)}</dd></div></dl>`;
  const content = `<div class="wrap app-themed"${appTheme(a)}>${breadcrumb(L(esc(a.short), esc(a.en)))}
<section class="app-hero"><div class="app-hero-copy reveal"><p class="eyebrow">${isGame ? T('Games') : T('Apps')} <span aria-hidden="true">·</span> <span class="keep" dir="ltr">${a.googlePlay ? 'iOS / Android' : 'iOS'}</span>${isGame ? '' : ` <span aria-hidden="true">·</span> ${catL(a.category)}`}</p><img class="app-icon app-hero-icon" src="${a.iconPath}" alt="${esc(a.short)}" data-i18n-alt="${messageId(esc(a.en))}" width="160" height="160"><h1>${L(esc(a.nameZhHant), esc(a.en))}</h1><p class="lead">${L(esc(a.shortDescription), esc(a.enDesc))}</p><div class="actions"><a class="button" href="${a.storeUrl}">${L('在 App Store 查看', 'View on the App Store')} ${arrow('↗')}</a>${a.googlePlay ? `<a class="button-glass" href="${a.googlePlay.url}">Google Play ${arrow('↗')}</a>` : ''}${a.slug === 'larry-cocktail' ? `<a class="button-glass" href="${site.steam.storeUrl}">${T('Buy on Steam')} ${arrow('↗')}</a>` : ''}<a class="button-glass" href="#howto">${T('How to use')} ${arrow('↓')}</a><a class="text-link" href="${policyURL(a)}">${isWebsiteOnly(a) ? L('隱私資訊', 'Privacy information') : L('隱私政策', 'Privacy policy')} ${arrow()}</a></div><div class="app-meta"><span class="pill" dir="ltr">iOS ${esc(minOS)}+</span>${a.googlePlay ? `<span class="pill" dir="ltr">Android ${esc(a.googlePlay.minimumOsVersion)}+</span>` : ''}<span class="pill">${a.googlePlay ? 'iOS · ' : ''}${esc(a.contentRating)}</span><span class="pill">${L(esc(a.genres.join(' · ')), esc(a.genres.map((g) => genreEn[g] || g).join(' · ')))}</span></div></div><div class="app-hero-shots reveal" aria-hidden="true">${heroShots}</div></section>
${a.slug === site.steam.slug ? renderSteamRelease({ site, app: a, L, T, esc, arrow }) : ''}
${renderAbout({ detail, isGame, T, esc })}
<section class="section" id="screens" aria-labelledby="screens-title"><div class="section-head reveal"><div><p class="eyebrow">App Store</p><h2 id="screens-title">${T('Screenshots')}</h2></div><p class="shot-count" dir="ltr">${item.images.length} / ${esc(item.device || 'iPhone')}</p></div>${renderShots({ app: a, media, esc, messageId })}</section>
<section class="section" id="howto" aria-labelledby="howto-title"><div class="section-head reveal"><div><p class="eyebrow">${L(guideCopy[isGame ? 'games' : 'apps'].zh, guideCopy[isGame ? 'games' : 'apps'].en)}</p><h2 id="howto-title">${T('How to use')}</h2></div></div><ol class="howto" data-gallery>${steps}</ol>${renderMore({ detail, T, esc })}<div class="howto-foot"><a class="button" href="${a.storeUrl}">${L('在 App Store 查看', 'View on the App Store')} ${arrow('↗')}</a>${a.googlePlay ? `<a class="button-glass" href="${a.googlePlay.url}">Google Play ${arrow('↗')}</a>` : ''}<a class="text-link" href="/guides/${isGame ? 'games' : 'apps'}/">${L(guideCopy[isGame ? 'games' : 'apps'].zh, guideCopy[isGame ? 'games' : 'apps'].en)} ${arrow()}</a><a class="text-link" href="/support/">${T('Support & FAQ')} ${arrow()}</a></div></section>
<section class="section">${spec}</section>
<section class="section app-support" id="support"><div class="app-support-copy glass reveal"><p class="eyebrow">${T('Downloads and support')}</p><h2>${L('下載與支援', 'Downloads and support')}</h2><p>${a.googlePlay ? '<bdi dir="ltr">iOS · </bdi>' : ''}${L('功能、系統需求、價格及 App 內購買項目，請以 App Store 的最新說明為準。', 'See the App Store listing for current features, requirements, pricing and in-app purchases.')}${a.googlePlay ? `<br><a href="${a.googlePlay.url}"><bdi dir="ltr">Android · Google Play</bdi> ${arrow('↗')}</a>` : ''}</p><div class="info-links"><a class="text-link" href="${policyURL(a)}">${L('閱讀隱私資訊', 'Read privacy information')} ${arrow()}</a><a class="text-link" href="${supportURL(a)}">${T('Support & Contact')} ${arrow()}</a><a class="text-link" href="/support/">${L('支援與常見問題', 'Support & FAQ')} ${arrow()}</a></div></div>${contactBox(a)}</section>
</div><section class="section more-works"><div class="wrap"><div class="section-head reveal"><div><p class="eyebrow">${T('More from FireSparkle')}</p><h2>${L('其他作品', 'Other apps and games')}</h2></div><a class="text-link" href="/${isGame ? '#games' : '#apps'}">${isGame ? L('所有遊戲', 'All games') : L('所有 App', 'All apps')} ${arrow()}</a></div><div class="resource-list reveal">${appRows('app', others)}</div></div></section>`;
  await save(`app/${a.slug}/index.html`, page({ path: appURL(a), title: `${a.nameZhHant}｜介紹、使用方式與畫面｜花火工作室 FireSparkle.Studio`, description: `${a.shortDescription} 完整介紹、主要功能、官方畫面、使用步驟與小提醒，以及 App Store 下載連結。`, content, navGroup: isGame ? 'games' : 'apps', extraHead: galleryHead }));

  // 《策略管理》的雙語隱私權與支援頁已隨 App 發布，直接沿用 public 內的原檔。
  if (a.slug === 'strategic-management') continue;

  // These apps retain their already published bilingual policy pages below.
  if (!['finatlas', 'luxury-guide', 'adhd-compass', 'larry-cocktail'].includes(a.slug)) {
    const p = a.policy;
    const original = await read(`data/privacy-sources/${p.policyTextFile}`);
    const text = original.replace(oldEmails, email);
    const headings = new Set([...policyTitles, ...(p.policyHeadings || [])]);
    const blocks = text.split('\n').filter((x) => x.trim()).map((line) => (numericHeading.test(line) || headings.has(line.trim()) ? `<h2>${esc(line)}</h2>` : `<p>${esc(line)}</p>`)).join('');
    const notice = `<div class="policy-note"><p>${isWebsiteOnly(a) ? T('This existing notice covers the app’s information webpage only, not all data handling within the app. Email us for details about app data, storage or deletion.') : T('This is the app’s existing privacy policy, with the contact address updated to firesparkle.studio@gmail.com. References to the old site concern the original support site. For this website, see the <a href="/website-privacy/">website privacy notice</a>.')}</p><p class="policy-original-note">${T('The privacy policy below is kept in its original Traditional Chinese. Email the studio if you need an explanation in another language.')}</p></div>`;
    const androidBlock = androidBlockFor(a.slug);
  const privacyContent = `<div class="wrap reading-wrap app-themed"${appTheme(a)}>${breadcrumb(L('隱私資訊', 'Privacy'), crumbLink(appURL(a), L(esc(a.short), esc(a.en))))}<header class="page-heading page-heading-app">${pageIcon(a)}<p class="eyebrow">${T('Privacy')}</p><h1>${L(`${esc(a.short)}<br>${isWebsiteOnly(a) ? '隱私資訊' : '隱私權政策'}`, `${esc(a.en)}<br>Privacy Policy`)}</h1><p class="lead">${p.policyUpdatedText ? `<span lang="zh-Hant" dir="ltr">${esc(p.policyUpdatedText)}</span>` : T('Based on the existing published policy')}</p></header>${androidBlock}${notice}<article class="policy-body" lang="zh-Hant">${blocks}</article><div class="policy-source"><p><a href="${supportURL(a)}">${L('支援與聯絡', 'Support & contact')} ${arrow()}</a></p><p>${L('隱私或資料問題：', 'Privacy questions: ')}<a href="${mailto(`${a.short}｜隱私問題 Privacy`)}">${email}</a></p><p class="small">${L(`彙整日期：${p.compiledZh || site.policyCompiledZh}`, `Compiled on ${p.compiledEn || site.policyCompiledEn}`)}</p></div></div>`;
    await save(`app/${a.slug}/privacy/index.html`, page({ path: policyURL(a), title: `${a.short}隱私資訊｜花火工作室 FireSparkle.Studio`, description: `${a.nameZhHant}的隱私政策與聯絡方式。`, content: privacyContent, navGroup: isGame ? 'games' : 'apps' }));
  }

  // Luxury Guide keeps its original bilingual support page below.
  if (['luxury-guide', 'adhd-compass'].includes(a.slug)) continue;

  // 支援與聯絡頁：App Store Connect 的支援網址；舊 GitHub 支援站的 support、contact、copyright 網址都轉到這裡
  const supportContent = `<div class="wrap reading-wrap app-themed"${appTheme(a)}>${breadcrumb(L('支援與聯絡', 'Support & contact'), crumbLink(appURL(a), L(esc(a.short), esc(a.en))))}<header class="page-heading page-heading-app">${pageIcon(a)}<p class="eyebrow">${T('Support & Contact')}</p><h1>${L(esc(a.nameZhHant), esc(a.en))}</h1><p class="lead">${L(esc(a.shortDescription), esc(a.enDesc))}</p></header>${a.slug === site.steam.slug ? renderSteamRelease({ site, app: a, L, T, esc, arrow }) : ''}${a.slug === 'stock-simulator' ? androidTermsFor(a.slug) : ''}${contactBox(a)}<nav class="support-links glass" aria-label="${esc(a.short)}"><a class="text-link" href="${policyURL(a)}">${isWebsiteOnly(a) ? L('隱私資訊', 'Privacy information') : L('隱私政策', 'Privacy policy')} ${arrow()}</a><a class="text-link" href="/support/">${L('支援與常見問題', 'Support & FAQ')} ${arrow()}</a><a class="text-link" href="${appURL(a)}#howto">${T('How to use')} ${arrow()}</a><a class="text-link" href="${a.storeUrl}">${L('在 App Store 查看', 'View on the App Store')} ${arrow('↗')}</a>${a.googlePlay ? `<a class="button-glass" href="${a.googlePlay.url}">Google Play ${arrow('↗')}</a>` : ''}</nav><p class="copyright-line" id="copyright" lang="zh-Hant">${esc(site.copyright)}</p></div>`;
  await save(`app/${a.slug}/support/index.html`, page({ path: supportURL(a), title: `${a.short}支援與聯絡｜花火工作室 FireSparkle.Studio`, description: `${a.nameZhHant}的使用支援、問題回報與聯絡方式。`, content: supportContent, navGroup: isGame ? 'games' : 'apps' }));
}

const larryPrivacy = JSON.parse(await read('data/larry-ios-privacy.json'));
await save('app/larry-cocktail/privacy/index.html', page({
  path: '/app/larry-cocktail/privacy/', title: '賴瑞的調酒研究室 iOS 隱私政策｜花火工作室 FireSparkle.Studio',
  description: '原生 iPhone／iPad 版的本機存檔、Apple 購買、通知、備份、刪除與聯絡方式。',
  content: renderLarryPrivacy(larryPrivacy, esc), navGroup: 'games'
}));

const luxuryLegal=JSON.parse(await read('data/luxury-guide-legal.json'));
for (const kind of ['privacy','terms']) {
  await save(`app/luxury-guide/${kind}/index.html`,page({path:`/app/luxury-guide/${kind}/`,title:`名牌指南 Luxury Guide｜${kind==='privacy'?'隱私政策 Privacy Policy':'使用條款 Terms of Use'}`,description:'名牌指南的資料處理、使用規則與聯絡方式。Luxury Guide privacy, terms and contact.',content:(kind==='privacy'?`<div class="wrap reading-wrap">${androidBlockFor('luxury-guide')}</div>`:`<div class="wrap reading-wrap">${androidTermsFor('luxury-guide')}<h2>iOS 版既有條款 / Existing iOS terms</h2></div>`)+renderLuxuryLegal(kind,luxuryLegal[kind],esc)}));
}
await save('app/compound-calculator/terms/index.html',page({path:'/app/compound-calculator/terms/',title:'複利計算器 Android 使用說明｜FireSparkle.Studio',description:'複利計算器 Android Pro 訂閱、資料與支援說明。',content:`<div class="wrap reading-wrap"><header class="page-heading"><h1>複利計算器<br>Android 使用說明</h1></header>${androidTermsFor('compound-calculator')}<nav class="support-links glass"><a href="/app/compound-calculator/privacy/">隱私政策 / Privacy</a><a href="/app/compound-calculator/support/">支援 / Support</a></nav></div>`}));

const pigNavigation = '<nav class="support-links glass"><a href="/app/perfect-pig/privacy/">隱私政策 / Privacy</a><a href="/app/perfect-pig/community/">社群規範 / Community rules</a><a href="/app/perfect-pig/delete-account/">帳號與資料刪除 / Account deletion</a><a href="/app/perfect-pig/support/">支援 / Support</a></nav>';
await save('app/perfect-pig/community/index.html',page({path:'/app/perfect-pig/community/',title:'完美養豬：園地社群規範｜FireSparkle.Studio',description:'豬友園地的參與規範、封鎖與檢舉方式。',content:`<div class="wrap reading-wrap"><header class="page-heading"><h1>完美養豬<br>園地社群規範</h1></header>${pigNavigation}${androidTermsFor('perfect-pig')}</div>`}));
const deletionParagraphs = text => text.split('\n').filter(line => line.trim()).map(line => `<p>${esc(line)}</p>`).join('');
await save('app/perfect-pig/delete-account/index.html',page({path:'/app/perfect-pig/delete-account/',title:'完美養豬：園地帳號與資料刪除｜FireSparkle.Studio',description:'不用重新安裝 App 即可提出完美養豬園地帳號與資料刪除請求。',content:`<div class="wrap reading-wrap"><header class="page-heading"><h1>完美養豬<br>園地帳號與資料刪除</h1><p class="lead">Account and data deletion · FireSparkle.Studio</p></header><a class="button" href="${mailto('完美養豬｜園地帳號與資料刪除請求 / Garden account deletion')}">提出帳號與資料刪除請求 / Request deletion ↗</a><article class="policy-body" lang="zh-Hant">${deletionParagraphs(androidTerms['perfect-pig'].deletionZh)}<details lang="en"><summary>English — Account and data deletion</summary>${deletionParagraphs(androidTerms['perfect-pig'].deletionEn)}</details></article>${pigNavigation}</div>`}));
await save('app/luxury-guide/support/index.html',page({path:'/app/luxury-guide/support/',title:'名牌指南 Luxury Guide｜支援與聯絡',description:'名牌指南的使用支援、資料管理與聯絡方式。Luxury Guide support.',content:renderLuxurySupport()}));

// --------------------------------------------------------------------------
// 隱私中心、支援、網站隱私說明、404
// --------------------------------------------------------------------------
// Preserve the original bilingual FinAtlas policy after adding its published product page.
const finatlasPrivacy = JSON.parse(await read('data/finatlas-privacy.json'));
await save('app/finatlas/privacy/index.html', page({
  path: '/app/finatlas/privacy/',
  title: 'FinAtlas 隱私政策 Privacy Policy｜花火工作室 FireSparkle.Studio',
  description: 'FinAtlas 的本機學習資料、訂閱、備份、支援信件與刪除方式。FinAtlas data, subscriptions, backups, support and deletion.',
  content: `<div class="wrap reading-wrap">${breadcrumb('FinAtlas 隱私政策 / Privacy Policy')}<header class="page-heading"><p class="eyebrow">FINATLAS</p><h1>隱私政策 / Privacy Policy</h1></header>${androidBlockFor('finatlas')}<nav class="policy-language-controls" aria-label="Policy language"><a href="#finatlas-zh" lang="zh-Hant">繁體中文</a><a href="#finatlas-en" lang="en">English</a></nav><article id="finatlas-zh" class="policy-body" lang="zh-Hant"><h2>FinAtlas 隱私政策</h2>${finatlasPrivacy['zh-Hant']}</article><article id="finatlas-en" class="policy-body" lang="en"><h2>FinAtlas Privacy Policy</h2>${finatlasPrivacy.en}</article><div class="policy-source"><a href="${mailto('FinAtlas | Privacy')}">${email}</a><p><a href="/support/">支援與聯絡 / Support</a></p></div></div>`
}));

await save('privacy/index.html', page({ path: '/privacy/', title: 'App 隱私政策｜花火工作室 FireSparkle.Studio', description: '依 App 查閱花火工作室各款 App 的資料處理、權限、保存與刪除方式。', content: `<div class="wrap reading-wrap privacy-list">${breadcrumb(L('App 隱私政策', 'App privacy'))}<header class="page-heading"><p class="eyebrow">${T('Privacy')}</p><h1>${L('隱私資訊', 'Privacy information')}</h1><p class="lead">${L('依作品查閱現有隱私說明與聯絡方式。', 'Find the available privacy information and contact details for each app or game.')}</p></header><div class="resource-list reveal">${appRows('privacy')}${mapleRow('privacy', arrow)}</div><p class="section-note">${L('這個官網本身的資料處理，請參閱<a href="/website-privacy/">網站隱私說明</a>。', 'For this website itself, see the <a href="/website-privacy/">website privacy notice</a>.')}</p></div>` }));

const faq = [
  ['如何管理訂閱或申請退款？', 'How do I manage a subscription or ask for a refund?',
    '若 App 提供 Apple App 內購買或訂閱，可在 iPhone「設定 → 你的姓名 → 訂閱項目」管理。退款請透過 <a href="https://reportaproblem.apple.com/">Apple 回報問題</a>提出，是否符合退款條件由 Apple 審核。刪除 App 不會自動取消訂閱。',
    'In-app purchases and subscriptions are handled by Apple. Manage them in iPhone Settings → your name → Subscriptions. Refunds are requested through <a href="https://reportaproblem.apple.com/">Apple’s Report a Problem</a> and reviewed by Apple. Deleting an app does not cancel its subscription.'],
  ['在哪裡查看 App 的隱私政策？', 'Where can I read an app’s privacy policy?',
    '前往<a href="/privacy/">隱私中心</a>，選擇對應作品即可查看。若有資料存取、更正或刪除問題，請來信並註明作品名稱。',
    'Visit the <a href="/privacy/">privacy centre</a> and choose the app or game. For questions about accessing, correcting or deleting data, email us and include the product name.'],
  ['可以協助找回 App 裡的資料嗎？', 'Can you help me recover data in an app?',
    '請先來信說明 App 名稱與狀況。各 App 的儲存與備份功能不同，部分資料只保存在你的裝置上，開發者可能無法存取或還原；刪除或重裝前，請先確認該 App 的備份方式。',
    'Email us with the app name and what happened. Storage and backup differ by app, and some data lives only on your device, where we cannot access or restore it. Check the app’s backup options before deleting or reinstalling.'],
];
await save('support/index.html', page({ path: '/support/', title: '支援與聯絡｜花火工作室 FireSparkle.Studio', description: '取得花火工作室 App 與遊戲的使用支援、回報問題，或與工作室聯絡。', content: `<div class="wrap">${breadcrumb(L('支援與聯絡', 'Support'))}<header class="page-heading"><p class="eyebrow">${T('Support & Contact')}</p><h1>${L('問題回報與聯絡', 'Support and contact')}</h1><p class="lead">${L('App 或遊戲有使用問題，請寄信說明。<br>合作與媒體聯繫也使用同一個信箱。', 'Email us with questions or bug reports about our apps and games. Use the same address for collaboration and press enquiries.')}</p></header>${renderSteamRelease({ site, app: bySlug[site.steam.slug], L, T, esc, arrow })}<section class="support-grid">${contactBox()}<div class="support-instructions glass reveal"><h2>${L('回報問題時請附上', 'What to include in a bug report')}</h2><ol><li>${L('你使用的 App 或遊戲名稱與版本。', 'The app or game name and version.')}</li><li>${L('使用的平台、裝置型號與系統版本。', 'Your platform, device model and operating system version.')}</li><li>${L('發生問題的步驟，以及預期看到的結果。', 'The steps that lead to the problem, and what you expected to see.')}</li><li>${L('如附截圖，請先遮住不必要的個人資訊。', 'If you attach screenshots, cover any personal details first.')}</li></ol><p>${L('不需要提供密碼、付款卡號或其他敏感內容。', 'We never need your passwords, card numbers or other sensitive details.')}</p></div></section><div class="resource-list">${mapleRow('support', arrow)}</div><section class="faq reveal"><p class="eyebrow">${T('Common questions')}</p><h2>${L('常見問題', 'Frequently asked questions')}</h2>${faq.map(([qz, qe, az, ae]) => `<details class="glass"><summary>${L(qz, qe)}</summary><p>${L(az, ae)}</p></details>`).join('')}</section><section class="section"><div class="section-head"><div><p class="eyebrow">${T('Contact')}</p><h2>${T('Follow us')}</h2></div><p>${T('Latest updates and behind-the-scenes posts on Instagram and Threads.')}</p></div><div class="footer-social">${socialLink('instagram')}${socialLink('threads')}</div></section></div>` }));

const wpZh = `<p>本說明適用於花火工作室 FireSparkle.Studio 官網（firesparkle.com）。各 App 的資料處理方式另見<a href="/privacy/">App 隱私政策</a>。App Store 開發者名稱為 Yung Wen Cheng。</p><h2>1. 瀏覽本網站</h2><p>本站提供作品介紹、下載連結、支援與隱私資訊，未設置會員帳號、付款表單、廣告、網站分析或追蹤像素，也不使用 Cookie。作品篩選與搜尋只在你的瀏覽器中運作，不會傳送內容。</p><p>你選擇的顯示語言會以 localStorage 儲存在你的瀏覽器本機，只用來在下次造訪時沿用語言，不會傳送給我們；清除瀏覽器網站資料即可移除。</p><p>本站由 GitHub Pages 託管。為傳送網頁、維持安全與排查錯誤，GitHub 可能處理 IP 位址、請求網址、瀏覽器資訊與存取紀錄，相關處理依 <a href="https://docs.github.com/zh/site-policy/privacy-policies/github-general-privacy-statement">GitHub 隱私聲明</a>辦理。本站字型（中文 Noto Serif TC 宋體、英文備援字型 Tinos）放在本站伺服器上；英文優先使用你裝置內建的 Times New Roman。本站不會向第三方字型服務發出請求。</p><h2>2. 電子郵件聯絡</h2><p>當你主動寄信至 ${email}，我們會收到寄件地址、姓名（如有提供）、信件內容及附件，用於回覆問題、提供支援與處理隱私請求。請只提供處理問題所需的資料。</p><p>工作室信箱使用 Gmail，郵件可能依服務安排在境外處理，相關處理適用 <a href="https://policies.google.com/privacy?hl=zh-TW">Google 隱私權政策</a>。我們於處理問題及必要的後續追蹤期間保留往來內容；目的完成且無法律或爭議處理上的保留必要後，會刪除不再需要的內容。我們不會將你的支援信件用於廣告行銷。</p><h2>3. 外部連結</h2><p>點選 App Store、Instagram、Threads、原政策頁或其他外部服務後，該服務依其自身的隱私政策處理資料。本站不會將 App 內的個人紀錄附加到下載連結。</p><h2>4. 查詢、更正與刪除</h2><p>如希望查詢、更正或刪除透過支援信件提供的個人資料，請寄信至 <a href="${mailto('FireSparkle.Studio｜隱私與資料請求')}">${email}</a>。我們會依請求內容處理；如有依法需保留的部分，會說明原因。郵件服務的備份清除時程由該服務管理。</p><h2>5. 說明更新</h2><p>若網站功能或使用的服務改變，本頁將更新並標示更新日期。</p>`;
const wpEn = `<p>This notice covers the FireSparkle.Studio (花火工作室) website at firesparkle.com. Each app’s own data practices are described in its <a href="/privacy/">app privacy policy</a>. Our App Store developer name is Yung Wen Cheng.</p><h2>1. Browsing this website</h2><p>The site offers app information, download links, support and privacy information. It has no accounts, payment forms, ads, analytics or tracking pixels, and it does not use cookies. Filtering and searching apps happens entirely in your browser.</p><p>Your chosen display language is saved in your browser’s localStorage so the site can remember it next time. It is never sent to us, and clearing the site’s data in your browser removes it.</p><p>The site is hosted on GitHub Pages. To deliver pages, keep the service secure and fix errors, GitHub may process your IP address, requested URLs, browser details and access logs under the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub General Privacy Statement</a>. Our fonts (Noto Serif TC for Chinese and Tinos as the Latin fallback) are served from this website, and Latin text uses the Times New Roman installed on your device when available, so no requests go to third-party font services.</p><h2>2. Contacting us by email</h2><p>When you email ${email}, we receive your address, your name (if given), your message and any attachments, and use them to answer questions, provide support and handle privacy requests. Please share only what is needed.</p><p>The studio mailbox runs on Gmail, so messages may be processed in other countries under the <a href="https://policies.google.com/privacy?hl=en">Google Privacy Policy</a>. We keep correspondence while handling your request and any necessary follow-up, then delete what is no longer needed unless the law or a dispute requires us to keep it. We never use support emails for marketing.</p><h2>3. External links</h2><p>When you follow a link to the App Store, Instagram, Threads, an original policy page or another service, that service handles data under its own policies. We never attach personal records from an app to download links.</p><h2>4. Access, correction and deletion</h2><p>To access, correct or delete personal information you sent us by email, write to <a href="${mailto('FireSparkle.Studio | Privacy request')}">${email}</a>. If anything must be kept by law, we will explain why. Backup deletion schedules are managed by the email provider.</p><h2>5. Updates</h2><p>If the site’s features or services change, we will update this page and its date.</p>`;
await save('website-privacy/index.html', page({ path: '/website-privacy/', title: '網站隱私說明｜花火工作室 FireSparkle.Studio', description: '花火工作室官網的連線資料、語言偏好、電子郵件聯絡及外部連結說明。', content: `<div class="wrap reading-wrap">${breadcrumb(L('網站隱私說明', 'Website privacy'))}<header class="page-heading"><p class="eyebrow">${T('Website privacy')}</p><h1>${L('網站隱私說明', 'Website privacy notice')}</h1><p class="lead">${L(`更新日期：${site.updatedZh}`, `Last updated ${site.updatedEn}`)}</p></header><div class="policy-note"><p>${T('The website privacy notice is available in Traditional Chinese and English.')}</p></div><div class="policy-language-controls"><button type="button" data-policy-switch="zh-Hant" aria-pressed="true">${T('Read the Traditional Chinese original')}</button><button type="button" data-policy-switch="en" aria-pressed="false">${T('Read the English version')}</button></div><article class="policy-body" data-policy-version="zh-Hant" lang="zh-Hant">${wpZh}</article><article class="policy-body" data-policy-version="en" lang="en" hidden>${wpEn}</article></div>` }));

await save('404.html', page({ path: '/404.html', title: '找不到頁面｜花火工作室 FireSparkle.Studio', description: '找不到指定頁面，請返回花火工作室首頁。', content: `<section class="wrap page-heading not-found"><img class="not-found-mark" src="${brandAsset('/assets/brand/firesparkle-mark-720.webp')}" alt="" width="180" height="180"><p class="eyebrow">${T('Page not found')}</p><h1>${L('找不到這個頁面', 'Page not found')}</h1><p class="lead">${L('網址可能有誤，或頁面已經移動。請返回首頁查看作品。', 'The address may be incorrect, or the page may have moved. Return to the homepage to browse our apps and games.')}</p><a class="button" href="/">${L('返回首頁', 'Back to home')} ${arrow()}</a></section>` }));

for (const kind of ['privacy', 'terms', 'support']) {
 await save(`app/adhd-compass/${kind}/index.html`, page({path: `/app/adhd-compass/${kind}/`, title: `ADHD Compass｜花火工作室 FireSparkle.Studio`, description: 'ADHD Compass 隱私、條款與支援資訊。', content: renderCompassPage(kind, esc)}));
}

for (const kind of ['privacy', 'support']) {
  const entry = maplePage(kind, email);
  await save(entry.path.slice(1) + 'index.html', page(entry));
}
const urls = ['/tomorrow/', '/app/maple-archive/privacy/', '/app/maple-archive/support/', '/app/adhd-compass/privacy/', '/app/adhd-compass/terms/', '/app/adhd-compass/support/', '/app/luxury-guide/privacy/', '/app/luxury-guide/terms/', '/app/luxury-guide/support/', '/app/compound-calculator/terms/', '/app/perfect-pig/community/', '/app/perfect-pig/delete-account/', '/', '/guides/games/', '/guides/apps/', '/privacy/', '/support/', '/website-privacy/', ...apps.flatMap((a) => [appURL(a), policyURL(a), supportURL(a)])];
await save('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...new Set(urls)].map((u) => `  <url><loc>${siteURL}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
await save('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${siteURL}/sitemap.xml\n`);
console.log(`Built FireSparkle.Studio website: ${apps.length} work pages, ${apps.length} privacy pages, ${apps.length} support pages, 7 shared pages, ${Object.values(media).reduce((n, m) => n + m.images.length, 0)} screenshots${base ? ` (base ${base})` : ''}.`);
