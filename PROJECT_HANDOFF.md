# 项目交接文档

更新时间：2026-11-30

## 1. 项目位置与目标

项目目录：`D:\work_jay\web`

这是长沙亚克力液压设备有限公司的轻量级 B2B 液压产品展示和询价网站。网站当前不处理在线支付，主要目标是：

- 展示齿轮泵、多路阀、液压马达等产品系列；
- 让客户通过 WhatsApp、电话或邮件联系销售；
- 收集设备和产品需求，帮助销售确认型号、采购数量和报价；
- 同时提供中文页和英文页，并兼容手机浏览器。

中文页面是内容和功能标准，英文页面应与中文页面保持结构、功能和联系方式一致。

## 2. 文件清单

- `public/`：静态资源目录（只有这里的文件会被上传）。
  - `public/index.html`：英文网页，默认入口。
  - `public/index-zh.html`：中文网页。
  - `public/hero-hydraulic.jpg`：首屏主视觉图，2227×1310，画面为齿轮泵、多路阀、马达三件产品。
  - `public/product-gear-pump.jpg`、`public/product-valve.jpg`、`public/product-motor.jpg`：产品卡片图，1670×1747。
  - `public/favicon.svg`、`public/favicon.ico`、`public/favicon.png`：站点图标，红色圆形 + 字母 H（`favicon.ico` 为标准 ICO 容器，内嵌 32×32 PNG）。
  - `public/_headers`：安全响应头（nosniff、SAMEORIGIN、Referrer-Policy、Permissions-Policy、CSP）与图片 1 天缓存 + stale-while-revalidate。
  - `public/robots.txt`、`public/sitemap.xml`：爬虫规则与站点地图。
  - `public/brand-changyuan.jpg`（536×286，HCHC 长源液压）、`public/brand-wany.jpg`（411×187，WANY）、`public/brand-dali.jpg`（355×202，镇江大力马达）：合作品牌区 logo，由销售提供的原图裁掉多余留白后生成。
- `src/worker.js`：Worker 入口，转发 `/api/quote` 给下面的处理函数，其余请求交给静态资源。
- `functions/api/quote.js`：报价接口实现，导出 `onRequestPost`，被 `src/worker.js` 调用。
- `参考网站.jpg`：销售提供的参考图片，仅作布局和内容方向参考（不在 `public/`，不对外）。
- `wrangler.toml`：Cloudflare Workers 配置，`main = "src/worker.js"`，静态资源目录 `./public`。
- `PROJECT_HANDOFF.md`：本交接文档（不在 `public/`，不对外）。

图片为 AI 生成的产品示意图，非实拍，正式上线前建议替换为客户提供的真实产品照片。

当前 Git 状态中，`index.html` 有未提交修改，其余新增文件尚未跟踪。不要覆盖或回退这些已有修改。

## 3. 三种独立联系方式

三种联系方式承担不同场景，不能合并成一个按钮：

1. **WhatsApp 即时联系**：用于快速咨询、发送产品照片和旧件照片。
   - 页面链接：`https://wa.me/8618673160716`
   - 显示号码：`+86 186 7316 0716`
2. **电话**：用于直接拨打销售电话。
   - 电话链接：`tel:+8618673160716`
   - 国内显示：`18673160716`
3. **邮件报价**：用于提交较完整的设备和产品需求，发往销售邮箱。
   - 邮箱：`ykltinazhang@zohomail.cn`

工作时间：周一至周五 8:00-17:00。页面目前承诺一个工作日内回复。

## 4. 当前报价表单行为

当前字段：

- 姓名，选填；
- 公司名称，选填；
- 联系电话，选填；
- 国家 / 地区，选填；
- 产品型号 / 需求，必填；
- 采购数量，必填；
- 产品图片，选填，最多 20 张，前端自动压缩后作为邮件附件发送；
- 备注信息，选填。

已按销售要求删除：客户邮箱、设备品牌、设备型号、OEM 配件编号。

提交按钮为“提交报价需求”/“Send Quote Request”。提交流程：

1. 前端把选中的图片逐张压缩（最长边 1600px，JPEG 质量 0.8，总量上限 4MB），转成 base64；
2. `fetch('POST /api/quote')`，把表单字段与附件以 JSON 提交；
3. Worker 校验必填项（产品型号、采购数量），图片数量上限 20 张、解码后总量上限 6MB；
4. 通过 Resend API 发信到 `env.QUOTE_TO`（默认 `ykltinazhang@zohomail.cn`），图片作为附件；
5. 成功后前端清空表单并提示“一个工作日内回复”。

回退机制与限制：

- 若 `RESEND_API_KEY` 未配置，接口返回 503，前端自动回退到 `mailto:` 打开邮件草稿，客户仍可手动发送；
- 若邮件服务不可达或返回错误，接口返回 502，同样回退到邮件草稿；
- `mailto:` 无法携带附件，回退时页面会提示客户把图片通过 WhatsApp 另发；
- 客户邮箱字段已删除，邮件不再设置 `reply-to`，销售需通过表单里的联系电话联系客户；
- 表单已加最简防刷：`website` 蜜罐字段 + `elapsed_ms` 提交耗时下限 2000ms，命中任一条件返回 400 `rejected`（两页前端会自动带上这两个字段，无需人工干预）；

## 5. 已完成的调整

- 中文页面已按销售参考图片重新整理；
- 英文页面已按中文页面同步结构和联系方式；
- 增加中英文语言切换；
- 增加手机端折叠菜单；
- 增加手机端固定“直接拨打销售”按钮；
- 首屏突出 WhatsApp 即时联系和邮件报价入口；
- 联系区域同时提供 WhatsApp、电话和邮箱入口；
- 报价表单改为生成邮件草稿；
- 移除无法真正上传并发送的照片控件；
- 增加采购数量字段；
- 产品型号 / 需求调整为选填，客户邮箱调整为必填；
- 按参考图红色标注将合作品牌改为“合肥为液”；
- 已检查主要 HTML 锚点、JavaScript 语法、电话/WhatsApp/邮箱链接和 `mailto:` 内容生成逻辑。

2026-11-30 本轮调整：

- 统一中英文移动端断点为 820px / 600px 两段式，原英文页的 900px 与 640px 断点已合并；
- 补齐 `<meta name="viewport" content="width=device-width, initial-scale=1.0">`；
- 新增 favicon（svg + ico + png），同时声明 `icon` 与 `shortcut icon`；
- 首屏新增产品主视觉图，产品卡片由纯文字标签改为图文卡片；
- 报价表单新增国家/地区、设备品牌、设备型号、OEM 配件编号四个选填字段，`mailto:` 正文同步包含这些字段；
- 新增 `canonical`、`hreflang`（en / zh-CN / x-default）、Open Graph 与 Twitter Card 标签，`og:image` 指向 `https://yakelihyd.com/hero-hydraulic.jpg`；
- 中文页规范地址改为无扩展名的 `/index-zh`，避免 Workers 静态资源的 307 跳转；
- 新增 `functions/api/quote.js`，报价表单改为 `fetch` 直发，失败时回退到邮件草稿；
- 已用浏览器验证两页在桌面与手机宽度下无布局错乱、无 JS 报错、图片为真实产品图；表单回退分支已验证。

## 6. 建议后续优先级

### 域名与搜索收录

当前站点已切换到自有域名 `https://yakelihyd.com`（阿里云注册，NS 指向 Cloudflare），旧 `workers.dev` 地址已做 301。后续工作转为内容与外链建设，并提交各搜索引擎收录。

换域名后需要同步替换的位置（全部是硬编码）：

1. 两个页面的 `canonical`
2. `hreflang` 三条（`en` / `zh-CN` / `x-default`）
3. `og:url`、`og:image`、`twitter:image`
4. 两页内 JSON-LD 里的 `@id`、`url`、`image`
5. `public/sitemap.xml` 的两个 `<loc>`
6. `public/robots.txt` 的 Sitemap 行
7. 建议在 `src/worker.js` 里对旧 `workers.dev` 域名做 301 跳转到新域名

换域名之后再去提交收录：Google Search Console、Bing Webmaster Tools、百度搜索资源平台，各自验证域名并提交 sitemap。国内客户还需配合备案 + 国内 CDN，否则访问速度与百度收录都会受限。

### 高优先级

- 用客户提供的真实产品照片替换首屏 `hero-hydraulic.jpg`（当前仍是 AI 合成图，产品卡片已是实拍）；
- 确认 WhatsApp 号码已注册并可正常接收消息；
- 确认站点最终域名（见上一节）。

### 中优先级

- 增加产品详情页（齿轮泵 / 多路阀 / 液压马达 各一页），只有 2 个页面时长尾词几乎没有入口；
- 向销售确认正式英文公司名。当前暂用：`Changsha Yake Li Hydraulic Equipment Co., Ltd.`；
- 确认默认入口是否继续使用英文 `index.html`，还是改为中文优先；
- 接入 Cloudflare Web Analytics：需在 Cloudflare 控制台开启并拿到 beacon token，再插入统计脚本。

### 已完成的站内 SEO

- `title` / `description` 已带地域（长沙）与品类（齿轮泵 / 多路阀 / 液压马达）关键词；
- H1 与首屏正文包含品类词与代理品牌；
- 产品图 `alt` 已带品牌与型号线索；
- 已加 JSON-LD：`Organization`（含电话、邮箱、所在地）、`WebSite`、`ItemList` 内含 3 个 `Product`；
- 已有 `canonical`、`hreflang`、Open Graph、`robots.txt`、`sitemap.xml`。


### 后端能力

已落地：`functions/api/quote.js`（由 `src/worker.js` 转发）提供 `POST /api/quote`，用 Resend 发信，未配置密钥时前端自动回退到邮件草稿。

仍需补的能力：

- 线索备份：把每次提交写入 D1 或 KV，避免邮件丢失后无记录；
- 附件：产品照片如需上传，用 R2 存储并在邮件里附下载链接；
- 防刷已做最简版本（蜜罐 + 耗时栅栏）；如需再加固，可加 Cloudflare Turnstile 或基于 IP 的 KV 计数。

## 7. 部署说明

`wrangler.toml` 当前内容指定：

- 项目名：`web`，生产地址 `https://yakelihyd.com`（`www.yakelihyd.com` 同样指向本站）；
- 旧地址 `https://web.amdoucom.workers.dev` 由 `src/worker.js` 301 跳转到新域名；
- Worker 入口：`src/worker.js`；
- `compatibility_date`：`2026-09-01`；
- 静态资源目录：`./public`，绑定名 `ASSETS`，`run_worker_first = true`（旧域名 301 依赖于此）；
- 自定义域名：`routes` 中以 `custom_domain = true` 绑定 `yakelihyd.com` 与 `www.yakelihyd.com`，域名注册在阿里云，NS 指向 Cloudflare（`celeste.ns.cloudflare.com` / `ganz.ns.cloudflare.com`）。

首次或更新部署：

```powershell
cd D:\work_jay\web
npx wrangler deploy
npx wrangler secret put RESEND_API_KEY     # 填入 Resend 后台创建的 API Key
```

可选变量：`QUOTE_TO`（默认 `ykltinazhang@zohomail.cn`）、`QUOTE_FROM`（默认 `onboarding@resend.dev`）。Resend 未验证自有域名时，发件地址只能用 `onboarding@resend.dev`，且只能发到 Resend 账号注册邮箱——因此 Resend 账号需用 `ykltinazhang@zohomail.cn` 注册，否则请先验证自有域名再改 `QUOTE_FROM`。

本地调试用 `npx wrangler dev --port 8787`，密钥放在项目根目录 `.dev.vars`（不要提交到仓库）。

注意：只有 `public/` 内的文件会被上传；`src/`、`wrangler.toml`、`PROJECT_HANDOFF.md`、`参考网站.jpg` 都不会对外提供。

修改后至少执行：

- HTML/JavaScript 语法检查；
- 中英文页面字段和联系方式对照；
- 手机宽度下的菜单、按钮、表单和固定拨号按钮检查；
- `npx wrangler deploy` 后确认 `/`、`/index-zh`、`/api/quote` 行为正常；
- `git diff --check`。

## 8. 不要未经确认加入的内容

不要恢复旧页面中的以下内容：

- TitanParts 公司名；
- 广州地址；
- 示例邮箱、示例电话；
- “工厂直供”等未确认宣传；
- 保证库存、仓库数据；
- 订单数量等不符合当前询价流程的字段；
- 未确认的质保、物流或交期承诺。

## 9. 新电脑接手提示词

```text
请继续处理 D:\work_jay\web 项目。

先读取 PROJECT_HANDOFF.md、public/index.html、public/index-zh.html、functions/api/quote.js、wrangler.toml 和 参考网站.jpg。

这是长沙亚克力液压设备有限公司的液压产品展示和询价网站。
中文页是内容标准，英文页同步调整。

必须保留三种独立联系方式：
1. WhatsApp 即时联系：https://wa.me/8618673160716
2. 电话直接通话：18673160716
3. 邮件报价表单，发往 ykltinazhang@zohomail.cn

当前优先处理：
- 增加国家、设备品牌/型号、OEM 编号字段；
- 首屏增加真实产品图片；
- 优化联系区域按钮层级；
- 统一移动端断点并测试手机和平板；
- 评估是否接入真正的后台表单服务和附件上传。

不要加入未经确认的 TitanParts、广州地址、示例联系方式、库存或工厂宣传。
```
