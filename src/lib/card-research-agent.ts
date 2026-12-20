import { z } from "zod";
import { productConfig } from "@/config/product";
import { getCourtMatchPlayerContext } from "@/lib/courtmatch-context";
import { getCard, getPlayer, rosterUpdatedAt } from "@/lib/demo-data";

export const researchQuestionSchema = z
  .string()
  .trim()
  .min(2, "请输入至少两个字符的问题")
  .max(600, "问题不能超过 600 个字符");

export const researchEvidenceSchema = z.object({
  label: z.string(),
  source: z.string(),
  updatedAt: z.string(),
  sampleSize: z.number().int().nonnegative().optional(),
  status: z.enum(["verified", "limited", "demo"]),
  detail: z.string(),
});

export const researchResponseSchema = z.object({
  title: z.string(),
  answer: z.string(),
  observation: z.enum(["supportive", "mixed", "cautious", "insufficient"]),
  evidenceStrength: z.enum(["strong", "moderate", "limited"]),
  evidence: z.array(researchEvidenceSchema).min(1),
  uncertainty: z.array(z.string()).min(1),
  nextChecks: z.array(z.string()).min(1),
  toolTrace: z.array(
    z.object({
      name: z.string(),
      status: z.literal("read-only"),
      summary: z.string(),
    }),
  ),
  disclaimer: z.string(),
  generatedAt: z.string(),
  modelVersion: z.string().min(1).max(160),
  // Kept server-side in the message row; never render provider usage to users.
  tokenUsage: z.record(z.string(), z.unknown()).optional(),
});

export type ResearchResponse = z.infer<typeof researchResponseSchema>;
export type CollectionContext = {
  collectionQuantity: number;
  positionQuantity: number;
};

/** Check private records only for questions that ask for a collection or position match. */
export function asksForHoldings(question: string) {
  return /重复(吗|了|持有|收藏|购买|入手|买|卡)|查重|买重|我的?(?:收藏里|收藏中|藏品|卡册|持仓|持有|已[有买]|买过|收过|有没有|有几张|有多少张)|我的收藏|我(?:已经|之前|是否|现在)?(?:有这张|收藏过|买过|收过|持有|拥有)|查(?:一下|看)?(?:持仓|收藏记录)|是否(?:已|有)(?:买|收|持有|入手|拥有)|\b(duplicate|my (?:portfolio|holdings|collection|cards)|do i (?:already )?(?:own|have|hold)|have i (?:bought|collected))\b/i.test(
    question,
  );
}

function formatPrice(value: number | undefined) {
  return value == null
    ? "暂无"
    : `¥${Math.round(value).toLocaleString("zh-CN")}`;
}

/**
 * This is an evidence workflow, not a predictive model. Every tool represented
 * here is read-only and its source quality is exposed in the resulting answer.
 */
export function researchCard(
  cardId: string,
  question: string,
  collection: CollectionContext = {
    collectionQuantity: 0,
    positionQuantity: 0,
  },
): ResearchResponse | null {
  const card = getCard(cardId);
  const player = card ? getPlayer(card.playerId) : undefined;
  if (!card || !player) return null;

  const now = new Date().toISOString();
  const context = getCourtMatchPlayerContext(player.name, player.id);
  const box = context?.boxScore;
  const isPerformanceQuestion =
    /赛季|表现|场均|得分|篮板|助攻|对位|球场|season|matchup|performance|points per game|box score/i.test(
      question,
    );
  const english = !/[\u4e00-\u9fff]/.test(question);
  const scored =
    context?.offensePointsPer100MatchupPossessions?.toFixed(1) ?? "—";
  const allowed =
    context?.defensePointsAllowedPer100MatchupPossessions?.toFixed(1) ?? "—";
  const matchupLine = context
    ? english
      ? `${player.name} · ${context.season}${context.status === "stale" ? " (archive)" : ""} · ${context.lastUpdated.slice(0, 10)}. Points scored / allowed per 100 matchup possessions: ${scored} / ${allowed} across ${context.offenseMatchupPossessions} offensive and ${context.defenseMatchupPossessions} defensive possessions.`
      : `${player.name} · ${context.season}${context.status === "stale" ? " 历史赛季" : ""}，截至 ${context.lastUpdated.slice(0, 10)}。每百对位回合得 ${scored} 分、失 ${allowed} 分，分别覆盖 ${context.offenseMatchupPossessions} 个进攻回合和 ${context.defenseMatchupPossessions} 个防守回合。`
    : english
      ? "No unique matchup record for this player."
      : player.name + " 暂无唯一匹配的对位数据。";
  const boxLine = box
    ? english
      ? `PBPStats · ${box.updatedAt.slice(0, 10)} · ${box.gamesPlayed} games. Per game: ${box.pointsPerGame.toFixed(1)} PTS, ${box.reboundsPerGame.toFixed(1)} REB and ${box.assistsPerGame.toFixed(1)} AST in ${box.minutesPerGame.toFixed(1)} minutes.`
      : `PBPStats 截至 ${box.updatedAt.slice(0, 10)} 共 ${box.gamesPlayed} 场，场均 ${box.minutesPerGame.toFixed(1)} 分钟、${box.pointsPerGame.toFixed(1)} 分、${box.reboundsPerGame.toFixed(1)} 篮板、${box.assistsPerGame.toFixed(1)} 助攻。`
    : english
      ? "No matched per-game data."
      : "没有对应的场均统计。";
  const cardDate =
    card.photoEvidence?.retrievedAt ??
    (card.demo ? productConfig.demoUpdatedAt : now);
  const isDuplicateQuestion = asksForHoldings(question);
  const isEvidenceQuestion = /证据|成交|行情|样本|价格|sales|evidence/i.test(
    question,
  );
  const hasThinSample = card.sales30d < 4 || card.dataCompleteness < 65;
  const observation = hasThinSample
    ? "insufficient"
    : card.change30d != null && card.change30d > 5
      ? "supportive"
      : card.change30d != null && card.change30d < -5
        ? "cautious"
        : "mixed";
  const evidenceStrength =
    card.demo || hasThinSample
      ? "limited"
      : card.dataCompleteness >= 85
        ? "strong"
        : "moderate";

  const evidence = [
    {
      label: "卡片身份核验",
      source: card.photoEvidence?.sourceName ?? "Nucleus 卡片目录",
      updatedAt: cardDate,
      status: card.demo ? ("demo" as const) : ("limited" as const),
      detail: `${card.releaseYear} ${card.productLine} · ${card.parallel === "Unspecified" ? "版本未披露" : card.parallel} · 卡号 ${card.cardNumber}${card.grade ? ` · ${card.gradingCompany} ${card.grade}` : ""}`,
    },
    {
      label: "市场样本",
      source: card.demo
        ? "Nucleus 演示市场指标"
        : card.sales30d
          ? "Nucleus 已核验成交汇总"
          : "目录未提供成交",
      updatedAt: cardDate,
      sampleSize: card.sales30d,
      status: card.demo
        ? ("demo" as const)
        : hasThinSample
          ? ("limited" as const)
          : ("verified" as const),
      detail: `近 30 日 ${card.sales30d} 笔成交样本；最近成交 ${formatPrice(card.latestSaleCny)}；30 日变化 ${card.change30d == null ? "暂无" : `${card.change30d > 0 ? "+" : ""}${card.change30d}%`}`,
    },
    {
      label: "供给与流动性",
      source: card.demo ? "Nucleus 演示市场指标" : "Nucleus 挂牌与成交汇总",
      updatedAt: cardDate,
      status: card.demo
        ? ("demo" as const)
        : card.listingsCount < 4
          ? ("limited" as const)
          : ("verified" as const),
      detail:
        !card.demo && !card.sales30d && !card.listingsCount
          ? "暂无挂牌和成交依据，无法评估流动性。"
          : `当前 ${card.listingsCount} 条挂牌记录；流动性 ${card.liquidity}/100。挂牌价不能替代真实成交价。`,
    },
    {
      label: "球员上下文",
      source: context
        ? "CourtMatch Analytics · " + context.season
        : player.demo
          ? "Nucleus 演示球员资料"
          : "NBA.com 名单快照",
      updatedAt:
        context?.lastUpdated ??
        (player.demo ? productConfig.demoUpdatedAt : rosterUpdatedAt),
      status:
        !context && player.demo ? ("demo" as const) : ("limited" as const),
      detail: matchupLine,
    },
    ...(box && context
      ? [
          {
            label: "赛季场均",
            source:
              "CourtMatch Analytics · " + context.season + " · " + box.source,
            status: "limited" as const,
            sampleSize: box.gamesPlayed,
            updatedAt: box.updatedAt,
            detail: boxLine,
          },
        ]
      : []),
  ];

  const ownership = collection.collectionQuantity + collection.positionQuantity;
  const ownershipLine =
    ownership > 0
      ? `你的私有收藏中有 ${collection.collectionQuantity} 张匹配记录，持仓中有 ${collection.positionQuantity} 张。两处可能指向同一张卡，请核对后再添加。`
      : "你的私有收藏和持仓中未发现匹配记录；这不代表你未在其他平台持有。";
  const baseConclusion =
    observation === "supportive"
      ? "现有站内指标呈现正向观察，但不足以证明未来价格会继续上涨。"
      : observation === "cautious"
        ? "现有站内指标偏谨慎，尤其应避免把挂牌价格当成可实现成交价。"
        : observation === "insufficient"
          ? "当前可用成交样本或完整度不足，系统不能形成可靠的行情判断。"
          : "现有指标没有形成一致方向，结论应保持中性并等待新增成交证据。";
  const answer = isDuplicateQuestion
    ? (english
        ? `This card matches ${collection.collectionQuantity} in your collection and ${collection.positionQuantity} in your portfolio. These records may refer to the same item.`
        : ownershipLine) +
      (isPerformanceQuestion ? " " + matchupLine + " " + boxLine : "")
    : isPerformanceQuestion
      ? [
          matchupLine,
          boxLine,
          english
            ? "On-court statistics do not establish card prices."
            : "赛场数据仅供研究，无法据此推算卡价。",
        ].join(" ")
      : isEvidenceQuestion
        ? `${baseConclusion} 目前最有用的证据是身份、成交样本、挂牌/流动性和球员上下文；其中演示或样本不足的来源不能被当作真实历史成交。`
        : baseConclusion;

  return researchResponseSchema.parse({
    title: `${player.displayNameZh} · ${card.releaseYear} ${card.brand} 研究`,
    answer,
    observation,
    evidenceStrength,
    evidence,
    uncertainty: [
      ...(card.demo
        ? ["当前卡片与行情数据标注为演示数据，不能用于真实估值或交易决策。"]
        : []),
      ...(hasThinSample
        ? [
            "近 30 日成交样本偏少或数据完整度不足，价格波动可能主要来自个别交易。",
          ]
        : []),
      "球员表现、伤病、交易和新增真实成交都可能迅速改变本次观察。",
    ],
    nextChecks: [
      "补充可追溯的已成交记录，并与挂牌记录分开比较。",
      "核对卡号、平行、评级与卡片图像，避免把相近版本混入样本。",
      "若准备新增关注或价格提醒，先预览条件和影响范围，再确认写入。",
    ],
    toolTrace: [
      {
        name: "card_identity",
        status: "read-only",
        summary: "核对年份、品牌、系列、平行与卡号",
      },
      {
        name: "market_evidence",
        status: "read-only",
        summary: "读取成交、挂牌、流动性与完整度指标",
      },
      {
        name: "player_context",
        status: "read-only",
        summary: "核对球员身份、赛季对位和场均统计",
      },
      ...(isDuplicateQuestion
        ? [
            {
              name: "collection_match",
              status: "read-only",
              summary: "仅在当前登录用户的私有收藏与持仓内核对重复",
            },
          ]
        : []),
    ],
    disclaimer: productConfig.disclaimer,
    generatedAt: now,
    modelVersion: "nucleus-research-agent-v1",
  });
}
