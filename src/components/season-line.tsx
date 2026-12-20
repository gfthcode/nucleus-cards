import type { CourtMatchPlayerContext } from "@/lib/courtmatch-context";
import styles from "./season-line.module.css";

export function SeasonLine({
  context,
  en,
}: {
  context: CourtMatchPlayerContext;
  en: boolean;
}) {
  const box = context.boxScore;
  if (!box)
    return (
      <div className={styles.empty}>
        {context.status === "stale"
          ? en
            ? "Historical season only. No per-game summary in this archive."
            : "仅有历史赛季对位，归档中没有场均统计。"
          : en
            ? "No matching per-game record for this season."
            : "这个赛季暂未匹配到场均统计。"}
      </div>
    );
  const fields = [
    [en ? "Points" : "得分", box.pointsPerGame],
    [en ? "Rebounds" : "篮板", box.reboundsPerGame],
    [en ? "Assists" : "助攻", box.assistsPerGame],
    [en ? "Minutes" : "上场分钟", box.minutesPerGame],
  ] as const;
  return (
    <div
      className={styles.strip}
      role="group"
      aria-label={en ? "Regular season per game" : "常规赛场均"}
    >
      <div className={styles.heading}>
        <span>
          {en ? "Regular season per game" : "常规赛场均"} · {box.gamesPlayed}
          {en ? " games" : " 场"} · {box.teamAbbreviation}
        </span>
        <span>
          {box.source} ·{" "}
          <time dateTime={box.updatedAt}>{box.updatedAt.slice(0, 10)}</time>
        </span>
      </div>
      <div className={styles.metrics}>
        {fields.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value.toFixed(1)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
