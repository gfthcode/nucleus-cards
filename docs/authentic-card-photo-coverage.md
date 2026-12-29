# 实物卡图与球员目录

本版使用项目内已审核的公开卡图清单。可从 [覆盖接口](/src/app/api/cards/photo-coverage/route.ts) 查看统计方法，也可访问 [线上结果](https://nucleus-cards.vercel.app/api/cards/photo-coverage)。

| 快照 | 范围 | 截止时间（UTC） |
| --- | --- | --- |
| [NBA 公开球员目录](https://www.nba.com/players) | 30 队，594 条球员记录，未区分合同类型 | 2026-09-24 |
| 实物卡图 | 510 名球员各一张正面图，其中 [257 张可翻看背面](https://nucleus-cards-gfthcode.netlify.app/market?kind=back) | 2026-12-29 |
| [CourtMatch 对位](https://github.com/gfthcode/courtmatch-analytics/blob/f7128f190f47c6cf4c39c5f0c75e43247795b238/data/manifest.json) | 2026–27 常规赛，NBA Stats 经 SportsDataverse 汇总，499 名球员 | 2026-12-18 |
| [CourtMatch 场均](https://github.com/gfthcode/courtmatch-analytics/blob/f7128f190f47c6cf4c39c5f0c75e43247795b238/data/player-stats.json) | 2026–27 常规赛，PBPStats，491 名球员 | 2026-12-08 |
| [CourtMatch 历史档案](https://gfthcode.github.io/courtmatch-analytics/) | 2025–26 赛季对位，500 名球员 | 2026-09-22 |

510 名有图球员中，447 名匹配本赛季对位，其中 444 名另有本赛季场均。34 名仅有历史对位，29 名暂无明确匹配。按球员 ID 和姓名共同核对，历史记录单独标注，不跨赛季拼接。每百回合按总得分和对位总回合计算，共使用 61,501 条有效记录，排除 851 条零回合记录。赛场表现不参与成交价计算。

目录中另有 84 名球员暂无匹配卡图，可在球队名录或覆盖接口查看。不要把目录总数解读成当日正式合同人数。21 张演示卡保留其原有详情地址，单独筛选，排除在以上实物统计之外。

## 待补图的卡号线索

[待补图名单](https://nucleus-cards.vercel.app/market#missing) 中有 57 人附有候选系列、卡号和原始出处，另有 27 人仍需核对卡号。进入[球员检索](https://nucleus-cards.vercel.app/teams#players) 选择「有卡号线索」，或在行情输入球员姓名或带 # 的完整卡号。目录球队与当前名单可能不同。例如 [#DPA-CJ](https://nucleus-cards.vercel.app/market?q=%23DPA-CJ) 在同一系列内对应篮网的 Chaney Johnson 和掘金的 Curtis Jones，需要核对姓名和球队。

[线索清单](../src/data/card-photo-leads.json) 按 NBA 球员 ID 和英文姓名同时匹配。19 条开卡追踪链接中有 10 条另附原帖，外站可能要求登录。链接仅供查证，不加载第三方帖子内容，不作为实物图、交易、价格或评级记录。补入实物图时同步移除该球员的线索，再核对覆盖统计。

2026-12-29 对照 [6 份 Topps 发行清单](../src/data/card-issuer-checklists.json)，确认 27 条原有卡号，另为 7 人补充 18 个不同卡号。合计 28 名球员的 45 条记录可以直接打开原始 PDF 对应页。部分 PDF 阅读器会从第一页打开，可按链接上的页码定位。以球员、系列、球队和卡号共同识别，清单本身不能证明实拍、平行版、评级或成交。

例如 [#BV-31](https://nucleus-cards.vercel.app/market?q=%23BV-31) 是 Cormac Ryan 的 Oklahoma City Blue 卡，[#DPA-CR](https://nucleus-cards.vercel.app/market?q=%23DPA-CR) 对应 Milwaukee Bucks。按姓名搜索只展示一名球员，按卡号搜索会先展示该版本及其出处。覆盖接口的 `research` 统计只涉及待补图名单，`missingPlayers[].references` 列出该球员的全部候选卡。没有核对到卡号时返回空数组。

中文姓名使用站内译名和音译，可能与其他媒体的译法不同。[译名表](../src/i18n/player-names-zh.ts) 按 NBA 球员 ID 关联。英文原名保留在球员目录和单卡详情中，切换语言不会修改卡号、原始来源或球员身份。

## 来源

| 原始目录 | 记录数 |
| --- | ---: |
| [HobbyScan](https://www.hobbyscan.com/cards) | 220 |
| [Collector Crypt](https://docs.collectorcrypt.com/marketplace/api) | 217 |
| [Phygitals](https://www.phygitals.com/docs/public-api) | 5 |
| [CardPricer](https://cardpricer.co/docs/api) | 10 |
| [Grumpy Dad Cards](https://grumpydadcards.com/basketball/atlanta-hawks/henri-veesaar/) | 20 |
| [Singlecards.eu](https://singlecards.eu/product-category/sports-cards/basketball-cards/) | 16 |
| [Sammelgeist](https://sammelgeist.de/jamaree-bouyea-topps-g-league-base-set-2024-25-nr.-1/SG111063) | 6 |
| [Taliko](https://taliko.de/products/basketball-nba-pat-spencer-2025-26-topps-nba-flagship-2026-golden-state-warriors-196-trading-card-original) | 2 |
| [Tradenatics](https://tradenatics.com/shop/basketball-nba-trading-cards-jersey-memorabilia/san-antonio-spurs-nba-tradenatics/harrison-ingram-2025-topps-notch-signatures-auto-signed-tns-hi-spurs-nm-mt/) | 1 |
| [Cardora](https://cardora.gr/en/proion/alpha-diallo-2024-25-panini-prizm-euroleague-13-orange-prizms-49) | 1 |
| [Aloha Card Shop](https://www.alohacardshop.com/products/2024-25-panini-revolution-ra-hol-daron-holmes-ii-auto10012725-ghj3n) | 1 |
| [Cardsnation.cz](https://www.cardsnation.cz/2021-22-panini-spectra-jock-landale-san-antonio-spurs-rc-asia-red-parallel--149/) | 1 |
| [CardEmpire](https://www.cardempire.hu/topps-chrome-justin-edwards-limit-088-129-rookie-geometric/) | 1 |
| [Big Apple Collects](https://www.bigapplecollects.com/nba/cards/mohamed-diawara-2026-topps-now-basketball-c14-nba-finals) | 1 |
| [Hobby House London](https://hobbyhouselondon.com/card/2024-25-topps-bowman-university-s-best-prospect-dual-relic-autograph-grant-nelson-pdra-gn--84685ede0ce93003) | 3 |
| [Card Hunter Collectibles](https://cardhuntercollect.com/shop/p/2026-27-topps-flagship-bruce-thornton-81bkc-91-1981-chrome-rc) | 1 |
| [Hoops Hobby](https://hoopshobby.com/2024/07/28/pacers-autographs-by-the-letter-j-part-1/) | 1 |
| [MK Cards](https://mkkards.com/pages/about-us) | 1 |
| [Sportovní archiv Zálesí](https://www.autogramy-sport.cz/cz-nba/) | 1 |
| [Sports Stuff Hub](https://www.sportsstuffhub.com/our-story) | 1 |

2026-12-29 补录 [Arthur Kaluma 的双面签名卡](https://www.sportsstuffhub.com/cardshop/p/2022-23-leaf-vivid-arthur-kaluma-inside-painting-autographs-ip-ak1)，原缺图名单累计补录 69/153 人。对照 [2022–23 Leaf Vivid 清单](https://mysportdex.com/en/checklists/nba/2022/leaf-vivid-basketball) 与实拍背面，卡号为 #IP-AK1，5/25 是这张卡的限量编号。保留球员大学时期的卡图，未录入挂牌价或推断评级。同店的 Spencer Jones 为棒球卡，已排除。

2026-12-29 新增 [Vít Krejčí 的签名新秀卡](https://www.autogramy-sport.cz/cz-nba/)，原缺图名单累计补录 68/153 人。图中为雷霆时期的 National Pride 签名卡，卡号 #NPS-VIT 对应 [2021–22 Panini Chronicles 清单](https://mysportdex.com/en/checklists/nba/2021/panini-chronicles-basketball)。原站只发布了正面，未核实平行版本、限量编号、评级或价格。

2026-12-26 补录 10 位球员的卡图，其中 9 人有正反面，累计覆盖原缺图名单的 67/153 人。双面卡保留原店链接，以卡背印刷号核对卡片。Justin Edwards 的卡号是 #161，088/129 为限量编号。Grant Nelson 的 #PDRA-GN 有两块布料，卡面只对应一位球员。[Henri Veesaar](https://grumpydadcards.com/basketball/atlanta-hawks/henri-veesaar/) 的 2026 Topps Flagship #299 使用同一幅左右合图，右半面逆时针转 90 度后阅读。

Tamar Bates 的 2021–22 Bowman Chrome University 粉折卡见 [MK Cards 商品 10256654303396](https://mkkards.com/products/2021-22-ousmane-dieng-bowman-chrome-university-pink-refractors-9-copy)。网址沿用了另一位球员的旧名称，实际商品标题、正背面姓名、背面 #39 与 [Topps 发行清单](https://www.topps.com/media/pdf/BowmanUBasketballChecklist.pdf) 对应。仅保留核对过的两张原图链接，卡背逆时针旋转 90 度。

Quenton Jackson 的大学签名卡只展示正面。[Hoops Hobby](https://hoopshobby.com/2024/07/28/pacers-autographs-by-the-letter-j-part-1/) 的同一篇文章有多名姓 Jackson 的球员，仅收录照片 4641，卡面印有 Texas A&M 和完整姓名。卡号 #CP-QJA 来自 [2022 Prizm Draft Picks College Penmanship Silver 清单](https://sportscarddatabase.com/basketball/2022/2022-panini-prizm-draft-picks/college-penmanship-prizms-silver/)。原文发表于 2024 年，未披露评级或成交信息。

另为 199 张已有的 Collector Crypt 实物卡补齐背图。逐张核对原卡 ID、来源地址、年份、系列、平行、卡号及正面，核实两面均可解码。Keyonte George 的正面链接更新过，已核对为同一张 PSA 卡，证书号为 156959441。背面不增加球员计数。共 237 张使用独立背图，20 张为原站合图。

2026-12-25 对照原缺图名单补录了 57 位球员，原有 441 条记录保持不变。41 张新增卡有背图。其中 19 张是原站将正反面排在同一张图上的实拍，按左右或上下分区显示。其余 22 张使用独立背图。只保存来源链接和卡片信息。

球员可对应早期的大学、OTE、发展联盟或欧洲联赛卡。保留实物系列，勿将现队写入历史卡。Pat Spencer 的商店标题混用了两个年份，卡背和[金州勇士发行清单](https://www.breakninja.com/basketball/26-27-Topps-Flagship-Basketball-Checklist-Golden-State-Warriors.php)均对应 2026 年 Topps 旗舰基础卡 #196。Vladislav Goldin 的卡面使用 Vlad Goldin，保留 [NBA 球员编号](https://www.nba.com/player/1642884/bio)。

2026-12-20 在 10 月 1 日的 432 人清单基础上，按姓名查询当时缺图的 162 人，12 人有候选。新增 9 人，另 3 人的图片直连未通过浏览器复验。霍福德沿用原编号，更新到能解码的同卡照片。10 条 CardPricer 记录都保留精确的 `/api/v1/cards/{id}` 链接，避免普通网页自动跳转到球员页或同号的不同版本。展示名称由原始字段和照片上可核对的信息组成。

目录更新时间表示最近一批变更。单卡详情保留每张图各自的核验日期，名单、赛季与图像更新时间相互独立。

每条记录保留来源、卡号、系列和当次核验时间。外站图片由原站提供，权利归原权利人。公开可读不代表获得转载许可。图像链接或来源内容可能失效，页面应仍可查看卡片信息和来源。卡图、评级、挂牌价、保险价值和赛场表现均不能证明成交。缺失的成交、价格变化与持仓估值保持未知。

## 维护

1. 核对公开来源的展示条件，在清单中保留原始链接。人工比对球员、年份、系列、卡号、平行和评级。不得用球员头像、合成卡面或相似球员填补缺口。
2. 只把审核过的记录放进独立的候选 JSON，格式参考 `src/data/public-card-photos.json` 和 `tests/unit/photo-intake.test.ts`。用下列命令试运行。它会读取允许的公开图片，检查冲突与解码，遇来源限制时停止该来源。
3. 审核拒绝清单后可增加 `--output <新文件>` 生成待复核清单。已有代表卡不会被替换。检查差异后再纳入仓库，保持来源时间，单独记录复验日期。
4. 取同一 CourtMatch 提交的 `data/` 目录，运行 `node scripts/import-courtmatch-season.mjs <data目录> <新文件.json> <完整提交SHA> 2026-27`。复核文件摘要、来源日期、匹配数和球员样本后再更新 `src/data/courtmatch-season.json`。脚本拒绝覆盖已有文件。历史快照单独保留。
5. 按 [行情验收流程](../skills/collector-market-validation/SKILL.md) 复测。新增来源需审查链接策略、访问条件及确切的身份匹配。

```sh
node scripts/merge-reviewed-card-photos.mjs \
  --existing src/data/public-card-photos.json \
  --roster src/data/nba-official-roster.json \
  --candidates reviewed.json
```
