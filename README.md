# Nucleus Cards · NBA 球星卡研究

**[访问官方网站（Netlify）](https://nucleus-cards-gfthcode.netlify.app)** · [备用站点（Vercel）](https://nucleus-cards.vercel.app)

国内访问建议优先使用 Netlify；不同地区和运营商的可达性可能存在差异。

**同一张文班亚马新秀卡，挂牌 ¥7,350，真的有人按这个价格买了吗？**

[打开交互示例](https://nucleus-cards-gfthcode.netlify.app/examples/asking-vs-sold) · [备用示例（Vercel）](https://nucleus-cards.vercel.app/examples/asking-vs-sold) · [查看单卡记录](https://nucleus-cards-gfthcode.netlify.app/cards/2#recent-sales) · [浏览行情](https://nucleus-cards-gfthcode.netlify.app/market) · [本地运行](#快速启动)

[![演示数据。文班亚马新秀卡的挂牌价为 7350 元，两笔成交样本为 6596 元和 6780 元。点击试试如何筛选。](public/nucleus-preview.png)](https://nucleus-cards-gfthcode.netlify.app/examples/asking-vs-sold)

[Try the bilingual demo](https://nucleus-cards-gfthcode.netlify.app/examples/asking-vs-sold) and select **EN**. Separate a seller’s asking price from two illustrative sales of the same NBA rookie card. Explore the sample range, inspect the records and share a public link. No account or API key is needed for this example.

示例中的三条记录均为演示数据。排除卖家报价后，两笔成交相差 ¥184。样本少时先看区间，无法据此推断真实市价。计算逻辑见 [market-math.ts](src/lib/market-math.ts)，页面实现见 [price-example.tsx](src/app/examples/asking-vs-sold/price-example.tsx)。

如果这个示例对你有用，可以点右上角 **Star** 收藏仓库。想了解这位球员在场上的表现，可以去 [CourtMatch 看文班亚马和格林的直接对位](https://gfthcode.github.io/courtmatch-analytics/duel/)。

## 项目简介

面向中国内地与中国香港 NBA 球星卡收藏者的行情监控、持仓管理与辅助分析 MVP。项目采用 Next.js App Router、TypeScript、Supabase 数据模型、Zod、Recharts、Vitest 与 Playwright；没有任何外部账号或 API Key 时也能以确定性的演示数据完整运行。

> 本平台提供的是收藏品行情与数据分析，不构成投资、医疗或交易建议，不承诺任何收益。球星卡价格可能大幅波动，用户应独立判断并承担风险。

## 已实现

- 蓝黑首页展示六张可暂停轮播的完整卡图，支持中英文、币种选择和快捷键搜索。
- 行情可浏览 510 名球员的实物卡图。按球员、别名、卡号、球队、年份或来源筛选，切换网格与表格，保存视图，选两至三张卡分享对比。
- [257 张卡可翻看背面](https://nucleus-cards-gfthcode.netlify.app/market?kind=back)。在网格点「翻面」或在详情选择另一面。图片准备好前保留当前卡面，可取消或重试。遇到加载失败，可在原卡位重新加载。放大后可旋转照片阅读小字。
- 在 [球队页](https://nucleus-cards-gfthcode.netlify.app/teams) 查询 30 支球队的目录快照。单卡详情展示来源和核验时间，[研究页](https://nucleus-cards-gfthcode.netlify.app/analysis?card=photo-202609027C240427) 分开显示 CourtMatch 2026–27 常规赛场均与对位数据的日期。可在 [双卡比较](https://nucleus-cards-gfthcode.netlify.app/market?compare=photo-202609027C240427%2Cphoto-2026081816C227516#compare) 查看两位球员的直接对位。历史数据会注明赛季。
- 卡片详情：CNY/HKD/USD 切换、7D/30D/90D/1Y 图表、成交样本、异常值、AI 证据和风险标签。
- 跨届新秀工具：默认对比 2023、2024、2025 届，可切换 2020—2026，并显示同届排名和估值观察。
- [免登录试记一张卡](https://nucleus-cards-gfthcode.netlify.app/practice?card=photo-202609027C240427)。直接用行情页的搜索别名或卡号核对卡片，选择买入币种、数量和单价。试用记录只留在当前页面，刷新清空。
- 邮箱魔法链接登录后管理个人持仓、私人收藏、关注与提醒规则。首次添加时按需创建私人收藏夹，持仓和收藏使用原始买入币种，数量和金额默认隐藏。关注与提醒目标价按 CNY 保存，提醒暂不推送。
- 未配置 Supabase 时，原本地持仓演示保留增删改、估值、未实现盈亏和球员代际分布。演示写入浏览器，不进入账号记录。
- 在[本机备份](https://nucleus-cards-gfthcode.netlify.app/market/backup)导出星标和最多八个筛选视图。另一浏览器或备用站可预览、去重、合并，文件只在本机处理。
- 在[隐私与数据](https://nucleus-cards-gfthcode.netlify.app/settings)下载本人收藏、持仓、关注和提醒的 JSON 文件。账号导出与本机备份不能混用。公开资料预览只作演示，自助注销尚未开放。
- 保留公开收藏演示、交易或签约提醒样例，以及支持 2020—2026 与角色球员批量打标的管理后台。
- 数据层：规范化 PostgreSQL 迁移、RLS 策略、种子数据、CSV 模板、适配器接口和 eBay Browse API 占位实现。
- 确定性 AI Provider：Zod 校验结构化输出，没有 Key 时不随机编造结论。
- PWA Manifest 与 Service Worker、深浅主题、桌面/移动响应式布局、键盘焦点、加载/空/错状态。
- API 输入校验、限流接口、管理员生产路由保护、账号导出/删除接口设计。

实物卡图和 21 张演示卡分开浏览。卡图来源、在售报价和已核实成交各自标注。没有可靠成交时不估价。2026 年 9 月 24 日的 NBA 公开球员目录含 594 名球员，其中 84 名尚无匹配卡图。该目录不区分合同类型。

[查看卡图覆盖口径](docs/authentic-card-photo-coverage.md) · [GitHub 调研](docs/github-reference-registry.md) · [复用与验收流程](docs/skill-registry.md)

## 快速启动

要求 Node.js 22.13+ 与 pnpm 11+；CI 使用 Node.js 24。

```bash
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

打开 [http://localhost:3000](http://localhost:3000)。默认 `NEXT_PUBLIC_DEMO_MODE=true`，不需要注册账号；右上角“演示账户”可查看登录与生产接入说明。管理后台在 `/admin`，演示模式直接可见，生产模式不会使用硬编码密码。

## 常用命令

```bash
pnpm lint          # ESLint
pnpm typecheck     # TypeScript strict 检查
pnpm test          # Vitest 单元/API 测试
pnpm test:coverage # 覆盖率
pnpm test:e2e      # Playwright 桌面端与移动端核心流程
pnpm build         # Next.js 生产构建
pnpm check         # lint + typecheck + unit test + build
```

首次运行 E2E 前安装 Chromium：

```bash
pnpm exec playwright install chromium
```

## 环境变量

完整模板见 [`.env.example`](./.env.example)。

| 变量                                    | 必需       | 用途                                   |
| --------------------------------------- | ---------- | -------------------------------------- |
| `NEXT_PUBLIC_DEMO_MODE`                 | 否         | `true` 时使用本地演示数据              |
| `NEXT_PUBLIC_APP_URL`                   | 否         | 应用公开地址                           |
| `NEXT_PUBLIC_SUPABASE_URL`              | 生产       | Supabase 项目 URL                      |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`         | 生产       | 浏览器端匿名 Key，配合 RLS             |
| `SUPABASE_SERVICE_ROLE_KEY`             | 服务端任务 | 仅服务端使用，禁止 `NEXT_PUBLIC_` 前缀 |
| `AI_PROVIDER`                            | 生产建议   | `vercel_gateway` 启用真实研究 Agent；本地可设为 `demo` |
| `AI_GATEWAY_API_KEY`                     | 仅本地开发 | Vercel 部署使用 OIDC；本地调用真实模型才需要该 Key |
| `AI_RESEARCH_MODEL`                      | 否         | Gateway 模型标识；默认 `openai/gpt-5.4-mini` |
| `EBAY_CLIENT_ID` / `EBAY_CLIENT_SECRET` | 可选       | 官方 eBay Browse API 凭据              |

## Supabase 初始化

1. 创建 Supabase 项目并启用邮箱或所需第三方认证。
2. 在 SQL Editor 执行 `supabase/migrations/0001_initial.sql`。
3. 再执行 `supabase/seed.sql` 写入球队、2020—2026 选秀届、跨代际演示球员、品牌、系列和来源元数据。
4. 将项目 URL 与 anon key 填入 `.env.local`。
5. 服务端导入任务才可使用 service role key；不要将它暴露到浏览器或提交到 Git。

迁移包含规范化实体、常用查询索引与用户私有表的 Row Level Security。`202609220003_research_documents_and_generation_metadata.sql` 会创建私有研究偏好、PDF 审核记录和非公开 Storage bucket；PDF 只会生成待审核草稿，不会自动新增收藏或持仓。

## CSV 导入

模板位于 `public/templates/sales-import-template.csv`。管理后台会解析并校验记录，将合法记录放入审核队列；社区提交和线下记录始终保留来源与授权状态，不会被包装成平台官方成交。

## 数据源与 AI

- `src/lib/adapters/types.ts` 定义统一接口与来源能力声明。
- `src/lib/adapters/demo.ts` 提供无需凭据的完整演示实现。
- `src/lib/adapters/ebay.ts` 只预留官方 Browse API 接入，不抓取网页。
- 卡淘、闲鱼、Carousell HK、Goldin 等未授权平台目前仅支持适配器占位、CSV 或人工审核输入。
- `src/lib/ai-analysis.ts` 定义可替换 Provider；演示实现根据确定性指标生成包含 `playerCohort` 和 `peerComparison` 的短期/中期结构化分析，并经过 Zod 校验。

详细说明见 [数据授权文档](./docs/data-authorization.md) 与 [API 文档](./docs/api.md)。

## 部署到 Vercel

1. 将本目录提交到你自己的 GitHub 仓库。
2. 在 Vercel 选择 **Add New → Project**，导入该仓库。
3. Framework Preset 保持 Next.js，安装命令使用 `pnpm install --frozen-lockfile`。
4. 先设置 `NEXT_PUBLIC_DEMO_MODE=true` 即可部署演示站；启用生产数据时再配置 Supabase 与其他服务端变量。

### 用户行为统计

如需查看页面访问、按钮点击和热力图，可在部署平台配置 `NEXT_PUBLIC_GA_ID`（GA4）与 `NEXT_PUBLIC_CLARITY_ID`（Microsoft Clarity）。详细事件与查看路径见 [`docs/analytics.md`](docs/analytics.md)。

### 许可证

本项目采用 [MIT License](LICENSE) 开源。
5. 部署后访问 `/api/health`，再检查首页、行情、卡片详情和持仓流程。

中国内地正式公开部署前，需要根据实际主体、服务器位置、域名和业务形态完成 ICP 备案/许可判断、网络安全与个人信息保护评估、数据跨境与数据源商业授权评估。Vercel 的可访问性和合规适用性也需单独评估。本仓库不构成法律意见。

## 项目结构

```text
src/app/               页面、动态路由与 Route Handlers
src/components/        行情、图表、持仓、提醒、隐私等组件
src/config/            产品名、币种、时区和免责声明集中配置
src/i18n/              简体中文与繁体中文国际化骨架
src/lib/               演示数据、指标、AI、校验、限流和适配器
src/types/             领域类型
supabase/migrations/   PostgreSQL 数据库迁移与 RLS
supabase/seed.sql      元数据种子脚本
tests/unit/            指标、AI、校验和 API 测试
tests/e2e/             Playwright 桌面/移动端核心流程
docs/                  架构、API、授权与截图说明
```

架构细节见 [docs/architecture.md](./docs/architecture.md)。

## 功能截图

仓库不提交自动生成的界面截图。发布前请按 [docs/screenshots/README.md](./docs/screenshots/README.md) 的命名和尺寸采集首页、行情、卡片、持仓与移动端截图，避免把真实账号或私有持仓带入图片。

## 路线图

1. 使用专用测试账号补充跨账号隔离及邮件投递验收，完善审计和提醒投递。
2. 在取得授权后接入 eBay Browse API 与核心中国市场数据合作方。
3. 增加服务端汇率、赛事/伤病官方数据源和调度任务。
4. 完成 zh-HK 全量翻译、通知渠道、图片上传与无障碍自动审计。
5. 增加多租户数据审核工作台、观测告警与生产备份/恢复演练。

## 贡献

请先阅读 [贡献指南](CONTRIBUTING.md)和仓库中的 [MIT License](LICENSE)。提交问题时请附复现步骤、卡片编号和可公开核验的来源。请勿上传私有持仓、交易凭证或未经授权的图片。
