# 实物卡图与球员目录

本版使用项目内已审核的公开卡图清单。可从 [覆盖接口](/src/app/api/cards/photo-coverage/route.ts) 查看统计方法，也可访问 [线上结果](https://nucleus-cards.vercel.app/api/cards/photo-coverage)。

| 快照 | 范围 | 截止时间（UTC） |
| --- | --- | --- |
| [NBA 公开球员目录](https://www.nba.com/players) | 30 队，594 条球员记录，未区分合同类型 | 2026-09-24 |
| 实物卡图 | 441 名球员各一张正面图，其中 7 张另有背图链接 | 2026-12-20 |
| [CourtMatch](https://gfthcode.github.io/courtmatch-analytics/) | 2025–26 赛季球场表现，数据集含 500 名球员，按身份匹配 | 2026-09-22 |

目录中另有 153 名球员暂无匹配卡图，可在球队名录或覆盖接口查看。不要把目录总数解读成当日正式合同人数。21 张演示卡保留其原有详情地址，单独筛选，排除在以上实物统计之外。

中文姓名使用站内译名和音译，可能与其他媒体的译法不同。[译名表](../src/i18n/player-names-zh.ts) 按 NBA 球员 ID 关联。英文原名保留在球员目录和单卡详情中，切换语言不会修改卡号、原始来源或球员身份。

## 来源

| 原始目录 | 记录数 |
| --- | ---: |
| [HobbyScan](https://www.hobbyscan.com/cards) | 220 |
| [Collector Crypt](https://docs.collectorcrypt.com/marketplace/api) | 206 |
| [Phygitals](https://www.phygitals.com/docs/public-api) | 5 |
| [CardPricer](https://cardpricer.co/docs/api) | 10 |

2026-12-20 在 10 月 1 日的 432 人清单基础上，按姓名查询当时缺图的 162 人，12 人有候选。新增 9 人，另 3 人的图片直连未通过浏览器复验。霍福德沿用原编号，更新到能解码的同卡照片。10 条 CardPricer 记录都保留精确的 `/api/v1/cards/{id}` 链接，避免普通网页自动跳转到球员页或同号的不同版本。展示名称由原始字段和照片上可核对的信息组成。

目录更新时间表示最近一批变更。单卡详情保留每张图各自的核验日期，名单、赛季与图像更新时间相互独立。

每条记录保留来源、卡号、系列和当次核验时间。外站图片由原站提供，权利归原权利人。公开可读不代表获得转载许可。图像链接或来源内容可能失效，页面应仍可查看卡片信息和来源。卡图、评级、挂牌价、保险价值和赛场表现均不能证明成交。缺失的成交、价格变化与持仓估值保持未知。

## 维护

1. 核对公开来源的展示条件，在清单中保留原始链接。人工比对球员、年份、系列、卡号、平行和评级。不得用球员头像、合成卡面或相似球员填补缺口。
2. 只把审核过的记录放进独立的候选 JSON，格式参考 `src/data/public-card-photos.json` 和 `tests/unit/photo-intake.test.ts`。用下列命令试运行。它会读取允许的公开图片，检查冲突与解码，遇来源限制时停止该来源。
3. 审核拒绝清单后可增加 `--output <新文件>` 生成待复核清单。已有代表卡不会被替换。检查差异后再纳入仓库，保持来源时间，单独记录复验日期。
4. 更新球场背景时，使用 `node scripts/import-courtmatch-player-context.mjs <CourtMatch公开数据目录> <新文件>`，检查赛季和数据时间。
5. 按 [行情验收流程](../skills/collector-market-validation/SKILL.md) 复测。新增来源需审查链接策略、访问条件及确切的身份匹配。

```sh
node scripts/merge-reviewed-card-photos.mjs \
  --existing src/data/public-card-photos.json \
  --roster src/data/nba-official-roster.json \
  --candidates reviewed.json
```
