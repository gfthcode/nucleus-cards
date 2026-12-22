import { getCourtMatchPlayerContext } from "@/lib/courtmatch-context";
import { CopyPublicLink } from "@/components/public-links";
import { galleryPath } from "@/lib/featured-cards";
import { exhibitionNote } from "@/lib/exhibition-notes";
import { publicUrl } from "@/lib/public-links";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  FileCheck2,
  ScanSearch,
} from "lucide-react";
import { getLocale } from "@/i18n/server";
import { displayPlayerName, displayTeamName } from "@/i18n/display-names";
import { getPlayer, getTeam, publicPhotoCards } from "@/lib/demo-data";
import { CardActions } from "./card-actions";
import { PhotoViewer } from "./photo-viewer";
import { CardVisual } from "./card-visual";
import type { Card, Player } from "@/types/domain";
import styles from "./photo-detail.module.css";

export async function PhotoDetail({
  card,
  player,
}: {
  card: Card;
  player: Player;
}) {
  const locale = await getLocale();
  const en = locale === "en";
  const source = card.photoEvidence;
  if (!source) return null;
  const matchup = getCourtMatchPlayerContext(player.name, player.id);
  const exhibit = galleryPath(card.id);
  const note = exhibitionNote(card.id, en);
  const cardPricer = source.sourceName === "CardPricer";
  const team = player.currentTeamId ? getTeam(player.currentTeamId) : undefined;
  const name = displayPlayerName(player, locale);
  const unknown = en ? "Not listed" : "未披露";
  const details = [
    [en ? "Card number" : "卡号", "#" + card.cardNumber.replace(/^#+/, "")],
    [
      en ? "Grade" : "评级",
      card.gradingCompany
        ? [card.gradingCompany, card.grade].filter(Boolean).join(" ")
        : unknown,
    ],
    [
      en ? "Variant" : "平行版本",
      card.parallel === "Unspecified" ? unknown : card.parallel,
    ],
    [
      en ? "Autograph" : "签名",
      card.autograph ? (en ? "Listed" : "有记录") : unknown,
    ],
  ];
  const related = publicPhotoCards
    .filter((c) => c.id !== card.id && c.productLine === card.productLine)
    .sort(
      (a, b) =>
        Number(b.releaseYear === card.releaseYear) -
          Number(a.releaseYear === card.releaseYear) ||
        Number(b.parallel === card.parallel) -
          Number(a.parallel === card.parallel),
    )
    .slice(0, 4);
  return (
    <main className={"page-shell inner-page " + styles.detail}>
      <nav aria-label={en ? "Breadcrumbs" : "面包屑"}>
        {exhibit && (
          <>
            <Link href={exhibit} prefetch={false}>
              {en ? "See in the gallery" : "在展廊中看这张卡"}
            </Link>
            <ChevronRight size={14} aria-hidden />
          </>
        )}
        <Link href="/market">{en ? "Card market" : "球星卡目录"}</Link>
        <ChevronRight size={14} aria-hidden />
        {team && (
          <>
            <Link href={"/teams/" + team.slug}>
              {displayTeamName(team, locale)}
            </Link>
            <ChevronRight size={14} aria-hidden />
          </>
        )}
        <Link href={"/players/" + player.id}>{name}</Link>
      </nav>
      <section className={styles.hero}>
        <PhotoViewer key={card.id} card={card} player={player} />
        <div className={styles.copy}>
          <div className={styles.eyebrow}>
            <FileCheck2 size={16} aria-hidden />
            {en ? "CARD PHOTOGRAPH" : "实物卡图"} · {source.sourceName}
          </div>
          <h1>{name}</h1>
          {name !== player.name && (
            <p className={styles.original} lang="en">
              {player.name}
            </p>
          )}
          <p className={styles.set}>
            {card.releaseYear} {card.productLine}
          </p>
          {note && <p className={styles.note}>{note}</p>}
          <dl>
            {details.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <section className={styles.proof}>
            <h2>{en ? "No verified sale yet" : "暂无已核验成交价格"}</h2>
            <p>
              {en
                ? "Match the number, parallel and grade before comparing prices. This catalogue provides a photograph, without a verified transaction."
                : "这里收录的是实物照片。比价时，请另查卡号、平行版本和评级都相同的成交记录。"}
            </p>
            {cardPricer && card.image?.frontUrl && (
              <a href={card.image.frontUrl} target="_blank" rel="noreferrer">
                {en ? "Open original photograph" : "打开卡片原图"}
                <ArrowUpRight size={15} aria-hidden />
              </a>
            )}
            <a
              href={source.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {cardPricer
                ? en
                  ? "CardPricer record (JSON)"
                  : "核对 CardPricer 记录（JSON）"
                : en
                  ? "View original card and photograph"
                  : "查看原始卡片与图片来源"}{" "}
              <ArrowUpRight size={15} aria-hidden />
            </a>
            <small>
              {en ? "Checked" : "目录核对"} {source.retrievedAt.slice(0, 10)}
            </small>
            <details>
              <summary>
                {cardPricer
                  ? en
                    ? "Catalogue description"
                    : "卡图信息"
                  : en
                    ? "Original catalogue title"
                    : "来源原始标题"}
              </summary>
              <p>{source.title}</p>
            </details>
          </section>
          <div className={styles.actions}>
            <Link
              className={styles.research}
              href={"/analysis?card=" + encodeURIComponent(card.id)}
            >
              <ScanSearch size={16} aria-hidden />
              {en ? "Research this card" : "研究这张卡"}
            </Link>
            <CardActions key={card.id} cardId={card.id} />
            <CopyPublicLink
              key={"share-" + card.id}
              url={publicUrl("/cards/" + encodeURIComponent(card.id))}
            />
          </div>
          <Link
            className={styles.compare}
            href={"/market?compare=" + encodeURIComponent(card.id)}
          >
            {en ? "Pick another card to compare" : "带上这张卡去对比"}{" "}
            <ArrowRight size={15} />
          </Link>
          <Link
            className={styles.compare}
            prefetch={false}
            href={"/practice?card=" + encodeURIComponent(card.id)}
          >
            {en ? "Try a portfolio entry" : "用这张卡试记一笔"}{" "}
            <ArrowRight size={15} aria-hidden />
          </Link>
          {matchup && (
            <a
              className={styles.compare}
              href={matchup.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              CourtMatch · {matchup.season}{" "}
              {en ? "player matchups" : "球员对位"}
              <ArrowUpRight size={15} aria-hidden />
            </a>
          )}
        </div>
      </section>
      {!!related.length && (
        <section className={styles.related}>
          <header>
            <h2>{en ? "More from this set" : "同系列卡片"}</h2>
            <Link href={"/market?q=" + encodeURIComponent(card.productLine)}>
              {en ? "Browse set" : "查看系列"} <ArrowRight size={14} />
            </Link>
          </header>
          <div>
            {related.map((c) => {
              const p = getPlayer(c.playerId);
              return p ? (
                <Link key={c.id} prefetch={false} href={"/cards/" + c.id}>
                  <CardVisual card={c} player={p} density="compact" />
                </Link>
              ) : null;
            })}
          </div>
        </section>
      )}
    </main>
  );
}
