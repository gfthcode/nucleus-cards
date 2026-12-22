import { CardVisual } from "@/components/card-visual";
import type { GalleryRecord } from "@/lib/featured-cards";
import styles from "./gallery.module.css";

export function Artwork({
  row,
  priority = false,
  lazy = false,
  frame = 1,
  mat = 0,
  back = false,
}: {
  row: GalleryRecord;
  priority?: boolean;
  lazy?: boolean;
  frame?: number;
  mat?: number;
  back?: boolean;
}) {
  return (
    <div className={styles.artwork} data-frame={frame} data-mat={mat}>
      <CardVisual
        card={row.card}
        player={row.player}
        density="image"
        immediate={!lazy}
        trackLoad
        priority={priority}
        side={back ? "back" : "front"}
      />
    </div>
  );
}

export function identity({ card }: GalleryRecord) {
  return [
    card.releaseYear + " " + card.productLine,
    "#" + card.cardNumber.replace(/^#+/, ""),
    card.grade && card.gradingCompany
      ? card.gradingCompany + " " + card.grade
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
