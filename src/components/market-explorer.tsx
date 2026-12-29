"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ArrowUp,
  ArrowUpRight,
  Columns2,
  ExternalLink,
  FlipHorizontal2,
  Grid2X2,
  List,
  RefreshCcw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { useI18n } from "@/i18n/client";
import { displayPlayerName, displayTeamName } from "@/i18n/display-names";
import {
  browseCards,
  cardKinds,
  comparisonLimit,
  findMissingPlayers,
  playerLeadHref,
  indexMarketRow,
  initialFilters,
  knownSale,
  marketHref,
  maxQueryLength,
  readMarketState,
  readSavedViews,
  scopes,
  sortOptions,
  type Filters,
  type MarketRow,
  type MarketState,
  type MissingPlayer,
  type View,
} from "@/lib/market-browser";
import { CardVisual } from "./card-visual";
import { useCardTurn } from "./use-card-turn";
import { DisplayedAmount, useCurrency } from "./currency-switcher";
import { MarketComparison, ShareView } from "./market-comparison";
import { readStars, starsKey, viewsKey, viewLimit } from "@/lib/market-backup";
import styles from "./market-explorer.module.css";

const changed = "nucleus-page-anchor";
function listen(callback: () => void) {
  window.addEventListener("popstate", callback);
  window.addEventListener(changed, callback);
  return () => {
    window.removeEventListener("popstate", callback);
    window.removeEventListener(changed, callback);
  };
}
function readSearch() {
  return window.location.search.slice(1);
}
function writeState(changes: Partial<MarketState>) {
  const state = readMarketState(new URLSearchParams(location.search));
  const next = marketHref({ ...state, ...changes });
  if (next !== location.pathname + location.search || location.hash) {
    window.history.replaceState(null, "", next);
    window.dispatchEvent(new Event(changed));
  }
}

function useLocalList<T>(key: string, decode: (raw: string | null) => T[]) {
  const [list, setList] = useState<T[]>([]);
  const [temporary, setTemporary] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    function read() {
      try {
        setList(decode(localStorage.getItem(key)));
      } catch {
        setTemporary(true);
      } finally {
        setReady(true);
      }
    }
    const timer = window.setTimeout(read, 0);
    function sync(event: StorageEvent) {
      if (event.key === key || event.key === null) read();
    }
    window.addEventListener("storage", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", sync);
    };
  }, [key, decode]);
  const save = useCallback(
    (next: T[]) => {
      setList(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
        setTemporary(false);
      } catch {
        setTemporary(true);
      }
    },
    [key],
  );
  return { list, save, temporary, ready };
}

const Product = memo(function Product({
  row,
  view,
  selected,
  full,
  starred,
  onChoose,
  onStar,
  ready,
  priority,
}: {
  priority: boolean;
  row: MarketRow;
  view: View;
  selected: boolean;
  full: boolean;
  starred: boolean;
  ready: boolean;
  onChoose: (id: string) => void;
  onStar: (id: string) => void;
}) {
  const { t, locale } = useI18n();
  const en = locale === "en";
  const name = displayPlayerName(row.player, locale);
  const source = row.photoEvidence;
  const { side, next, unavailable, select } = useCardTurn();
  const [failedFace, setFailedFace] = useState<typeof side>();
  const [photoAttempt, setPhotoAttempt] = useState(0);
  const canFlip =
    view !== "table" && !row.demo && source &&
    row.image?.cardId === row.id && row.image.imageVerified && row.image.backUrl;
  const back = side === "back";
  const flipLabel = back ? t("market.front") : t("market.back");
  const flipAction = next
    ? en ? "Cancel flip" : "取消翻面"
    : en ? "Flip card" : "翻面";
  const compareLabel = selected
    ? en
      ? "Remove from comparison"
      : "移出对比"
    : en
      ? "Add to comparison"
      : "加入对比";
  const watchLabel = starred
    ? en
      ? "Remove local star"
      : "取消本机星标"
    : en
      ? "Star on this device"
      : "添加本机星标";
  const identity =
    name +
    " " +
    row.releaseYear +
    " " +
    row.productLine +
    " #" +
    row.cardNumber.replace(/^#+/, "");
  const controls = (
    <div className={styles.productTools}>
      {canFlip && (
        <button
          type="button"
          className={styles.flip}
          aria-label={flipAction + " · " + identity}
          data-pending={next ? true : undefined}
          aria-pressed={back}
          title={next ? flipAction : flipLabel}
          disabled={!ready}
          onClick={() => select(back ? "front" : "back")}
        >
          {next ? <span className={styles.loadingRing} aria-hidden /> : (
            <svg width="16" height="16" aria-hidden>
              <use href="#market-flip" />
            </svg>
          )}
          <span>{next ? en ? "Cancel" : "取消" : en ? "Flip" : "翻面"}</span>
        </button>
      )}
      <button
        type="button"
        aria-label={compareLabel + " · " + identity}
        aria-pressed={selected}
        disabled={!ready || (!selected && full)}
        title={
          !selected && full
            ? en
              ? "Select up to three cards"
              : "最多同时对比三张卡"
            : compareLabel
        }
        onClick={() => onChoose(row.id)}
      >
        <svg width="16" height="16" aria-hidden>
          <use href="#market-columns" />
        </svg>
      </button>
      <button
        type="button"
        aria-label={watchLabel + " · " + identity}
        disabled={!ready}
        aria-pressed={starred}
        title={watchLabel}
        onClick={() => onStar(row.id)}
      >
        <svg
          width="16"
          height="16"
          aria-hidden
          fill={starred ? "currentColor" : "none"}
        >
          <use href="#market-star" />
        </svg>
      </button>
    </div>
  );
  const evidence = source ? (
    <a
      aria-label={
        (en ? "Photo source" : "卡图来源") +
        " · " +
        source.sourceName +
        " · " +
        name
      }
      title={source.retrievedAt.slice(0, 10)}
      href={
        source.sourceName === "CardPricer" && row.image?.frontUrl
          ? row.image.frontUrl
          : source.sourceUrl
      }
      target="_blank"
      rel="noreferrer"
    >
      {source.sourceName}{" "}
      <svg width="11" height="11" aria-hidden>
        <use href="#market-out" />
      </svg>
    </a>
  ) : (
    <span>{t("market.demoNotSale")}</span>
  );
  const href = "/cards/" + row.id;
  if (view === "table")
    return (
      <tr data-evidence={row.demo ? "demo" : "photo"}>
        <td>
          <Link aria-label={identity} href={href} prefetch={false}>
            <b>{name}</b>
            <small>
              {row.releaseYear} {row.productLine} · {row.parallel} · #
              {row.cardNumber.replace(/^#+/, "")}
            </small>
          </Link>
        </td>
        <td>
          {row.gradingCompany
            ? [row.gradingCompany, row.grade].join(" ")
            : en
              ? "Unlisted"
              : "未披露"}
        </td>
        <td>{evidence}</td>
        <td>
          {knownSale(row) ? (
            <DisplayedAmount cny={knownSale(row)} />
          ) : (
            t("market.noSales")
          )}
        </td>
        <td>
          {row.change30d == null
            ? "–"
            : (row.change30d > 0 ? "+" : "") + row.change30d + "%"}
        </td>
        <td>{row.sales30d}</td>
        <td>{row.demo || row.sales30d > 0 ? row.liquidity + "/100" : "–"}</td>
        <td>{controls}</td>
      </tr>
    );
  return (
    <article
      className={styles.product}
      data-selected={selected}
      data-evidence={row.demo ? "demo" : "photo"}
    >
      <Link
        aria-label={identity}
        href={href}
        prefetch={false}
        data-analytics-event="card_viewed"
        data-analytics-label={row.player.name}
      >
        <CardVisual
          key={photoAttempt}
          card={row}
          player={row.player}
          density="compact"
          priority={priority}
          side={side}
          onPhotoError={source && !row.demo ? () => setFailedFace(side) : undefined}
          next={next && next.side === failedFace ? {
            ...next,
            ready: () => {
              setFailedFace(undefined);
              next.ready();
            },
          } : next}
        />
      </Link>
      {failedFace === side && !next && (
        <button
          type="button"
          className={styles.reloadPhoto}
          aria-label={(en ? "Retry photo" : "重试加载卡图") + " · " + identity}
          onClick={(event) => {
            // Keep the user's place when the retry control disappears.
            event.currentTarget.closest("article")?.querySelector("a")?.focus({ preventScroll: true });
            setFailedFace(undefined);
            setPhotoAttempt((n) => n + 1);
          }}
        >
          <RefreshCcw size={13} aria-hidden />
          {en ? "Retry" : "重新加载"}
        </button>
      )}
      <footer>
        <div className={styles.evidence}>
          {next ? (
            <span className={styles.turnPending} role="status">
              {back
                ? en ? "Loading front…" : "正在加载正面…"
                : en ? "Loading back…" : "正在加载背面…"}
            </span>
          ) : source && (
            <span>
              {en ? "Card details & photo source" : "卡片资料与图片来源"}
            </span>
          )}
          {evidence}
        </div>
        {controls}
        {unavailable && (
          <small className={styles.backError} role="status">
            {unavailable === "back"
              ? en ? "Back unavailable. Flip to retry." : "背面暂时无法加载，可再次翻面重试。"
              : en ? "Front unavailable. Flip to retry." : "正面暂时无法加载，可再次翻面重试。"}
          </small>
        )}
      </footer>
    </article>
  );
});

function unique(values: (string | undefined)[]) {
  return [...new Set(values.filter((v): v is string => !!v))].sort((a, b) =>
    a.localeCompare(b, "en"),
  );
}
function years(values: number[]) {
  return [...new Set(values.filter((y) => y > 0))].sort((a, b) => b - a);
}

export function MarketExplorer({
  rows,
  missing,
}: {
  rows: MarketRow[];
  missing: MissingPlayer[];
}) {
  const { t, locale } = useI18n();
  const en = locale === "en";
  const { currency, rates } = useCurrency();
  const params = useSearchParams();
  // App Router navigation updates history in its commit phase, after render.
  // Let the synchronous filter store reread that URL on same-page navigation.
  useEffect(() => {
    window.dispatchEvent(new Event(changed));
  }, [params]);
  useEffect(() => {
    function openSection() {
      const id = window.location.hash.slice(1);
      if (id !== "coverage" && id !== "missing") return;
      const details = document.getElementById(id);
      if (details instanceof HTMLDetailsElement) {
        details.open = true;
        details.scrollIntoView({ block: "start" });
        details.querySelector("summary")?.focus({ preventScroll: true });
      }
    }
    openSection();
    window.addEventListener("hashchange", openSection);
    return () => window.removeEventListener("hashchange", openSection);
  }, []);
  const search = useSyncExternalStore(listen, readSearch, () =>
    params.toString(),
  );
  const state = useMemo(
    () => readMarketState(new URLSearchParams(search)),
    [search],
  );
  const { filters: f, view } = state;
  const [advanced, setAdvanced] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [onlyStars, setOnlyStars] = useState(false);
  const views = useLocalList(viewsKey, readSavedViews);
  const stars = useLocalList(starsKey, readStars);
  const { list: starIds, save: saveStars } = stars;

  const data = useMemo(() => {
    const teams = new Map(
      rows.flatMap((row) =>
        row.team ? [[row.team.abbreviation, row.team] as const] : [],
      ),
    );
    return {
      index: rows.map(indexMarketRow),
      ids: new Map(rows.map((r) => [r.id, r])),
      teams: Array.from(teams.values()).sort((a, b) =>
        a.abbreviation.localeCompare(b.abbreviation, "en"),
      ),
      sources: unique(rows.map((r) => r.photoEvidence?.sourceName)),
      brands: unique(rows.map((r) => r.brand)),
      years: years(rows.map((r) => r.releaseYear)),
      drafts: years(rows.map((r) => r.draftYear)),
    };
  }, [rows]);
  const watched = useMemo(
    () => new Set(starIds.filter((id) => data.ids.has(id))),
    [starIds, data],
  );
  const chosen = useMemo(
    () => state.selected.flatMap((id) => data.ids.get(id) ?? []),
    [data, state.selected],
  );
  const comparison = chosen.map((c) => c.id);
  const select = useCallback(
    (id: string) => {
      const current = readMarketState(
        new URLSearchParams(location.search),
      ).selected.filter((i) => data.ids.has(i));
      writeState({
        selected: current.includes(id)
          ? current.filter((i) => i !== id)
          : [...current, id].slice(0, comparisonLimit),
      });
    },
    [data],
  );
  const star = useCallback(
    (id: string) => {
      saveStars(
        watched.has(id) ? starIds.filter((i) => i !== id) : [...starIds, id],
      );
    },
    [watched, starIds, saveStars],
  );
  const filtered = useMemo(
    () => browseCards(data.index, f, onlyStars ? watched : undefined),
    [data, f, onlyStars, watched],
  );
  const playerCount = new Set(filtered.map((row) => row.player.name)).size;
  const waiting = useMemo(
    () =>
      onlyStars || (filtered.length && !/[#＃]/.test(f.query))
        ? []
        : findMissingPlayers(missing, f),
    [missing, f, onlyStars, filtered.length],
  );
  const photoCount = filtered.filter((row) => row.photoEvidence).length;
  const href = marketHref({ ...state, selected: comparison });
  const active = Object.keys(initialFilters).filter(
    (k) => f[k as keyof Filters] !== initialFilters[k as keyof Filters],
  );
  const kindNames = en
    ? ["All cards", "Autographs", "Rookies", "Grade 10", "Graded", "Back photo"]
    : ["全部卡片", "签名卡", "新秀卡", "评级 10", "评级卡", "有背面图"];
  const orderNames = en
    ? [
        "Featured",
        "Name A–Z",
        "Newest year",
        "Oldest year",
        "Highest grade",
        "Highest sale",
      ]
    : [
        "精选优先",
        "姓名 A–Z",
        "发行年份从新到旧",
        "发行年份从旧到新",
        "评级从高到低",
        "成交价从高到低",
      ];
  const scopeNames = en
    ? ["Real card photos", "Demo samples", "All records"]
    : ["实物卡图", "演示样本", "全部记录"];
  function set(values: Partial<Filters>) {
    writeState({ filters: { ...f, ...values } });
  }
  function reset() {
    setOnlyStars(false);
    writeState({ filters: initialFilters });
  }
  const products = filtered.map((row, i) => (
    <Product
      priority={i < 3}
      key={row.id}
      row={row}
      view={view}
      selected={comparison.includes(row.id)}
      full={comparison.length >= comparisonLimit}
      starred={watched.has(row.id)}
      ready={stars.ready}
      onChoose={select}
      onStar={star}
    />
  ));
  const priceLabel = (amount: number) =>
    Math.round(amount * rates.rates[currency]).toLocaleString(
      en ? "en-US" : "zh-CN",
    );
  const low = priceLabel(1000),
    high = priceLabel(5000);
  const unit =
    currency !== "CNY" && rates.source !== "live" ? "≈ " + currency : currency;
  const advancedCount = active.filter((k) =>
    [
      "source",
      "draftYear",
      "risk",
      "cohort",
      "price",
      "onlySales",
      "highLiquidity",
    ].includes(k),
  ).length;
  return (
    <section
      className={styles.explorer}
      id="market-search"
      aria-busy={!stars.ready || !views.ready}
      aria-label={t("market.browserLabel")}
    >
      {/* Define repeated catalogue icons only once, keeping every real card in the scrollable DOM. */}
      <svg
        aria-hidden="true"
        width="0"
        height="0"
        style={{ position: "absolute" }}
      >
        <defs>
          <Columns2 id="market-columns" size={16} />
          <FlipHorizontal2 id="market-flip" size={16} />
          <Star id="market-star" size={16} fill="inherit" />
          <ExternalLink id="market-out" size={11} />
        </defs>
      </svg>
      <div className={styles.tabs}>
        <div
          className={styles.scopes}
          role="group"
          aria-label={en ? "Catalog scope" : "卡片目录范围"}
        >
          {scopes.map((scope, i) => (
            <button
              type="button"
              key={scope}
              disabled={!stars.ready}
              aria-pressed={f.scope === scope}
              onClick={() => set({ scope })}
            >
              {scopeNames[i]}
            </button>
          ))}
        </div>
        <div className={styles.tools}>
          <button
            type="button"
            disabled={!stars.ready}
            aria-pressed={onlyStars}
            onClick={() => setOnlyStars(!onlyStars)}
          >
            <Star size={15} aria-hidden />
            {en ? "Local stars" : "本机星标"} {watched.size}
          </button>
          <button
            type="button"
            disabled={!views.ready}
            aria-expanded={saving}
            onClick={() => setSaving(!saving)}
          >
            {t("market.saveView")}
          </button>
          <ShareView key={href} href={href} />
        </div>
      </div>
      {saving && (
        <form
          className={styles.save}
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            views.save(
              [
                { ...f, id: String(Date.now()), name: name.trim() },
                ...views.list,
              ].slice(0, viewLimit),
            );
            setName("");
            setSaving(false);
          }}
        >
          <input
            aria-label={t("market.viewName")}
            placeholder={t("market.viewNamePlaceholder")}
            value={name}
            maxLength={48}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" disabled={!name.trim()}>
            {t("market.save")}
          </button>
          <small>
            {en
              ? "Up to 8 filters on this device. Stars are private to this browser."
              : "最多保留 8 组本机筛选，链接不含星标记录。"}{" "}
            <Link
              style={{ color: "var(--focus)" }}
              prefetch={false}
              href="/market/backup"
            >
              {en ? "Back up or restore" : "备份或恢复"} →
            </Link>
          </small>
        </form>
      )}
      {!!views.list.length && (
        <div className={styles.saved} aria-label={t("market.savedViews")}>
          {views.list.map((saved) => {
            const { name, id, ...filters } = saved;
            return (
              <span key={id}>
                <button
                  type="button"
                  onClick={() => {
                    setOnlyStars(false);
                    writeState({ filters });
                  }}
                >
                  {name}
                </button>
                <button
                  type="button"
                  aria-label={t("market.removeView") + " " + name}
                  onClick={() =>
                    views.save(views.list.filter((v) => v.id !== id))
                  }
                >
                  <X size={13} />
                </button>
              </span>
            );
          })}
        </div>
      )}
      {(stars.temporary || views.temporary) && (
        <p role="status">
          {en
            ? "Device storage is disabled. Changes last for this visit only."
            : "当前浏览器禁止存储，改动仅在本次浏览有效。"}
        </p>
      )}
      <div
        className={styles.controls}
        data-expanded={
          advanced || [f.team, f.year, f.brand].some((v) => v !== "all")
        }
      >
        <label className={styles.search}>
          <Search size={17} aria-hidden />
          <input
            type="search"
            aria-label={en ? "Search this catalogue" : "在目录中搜索"}
            maxLength={maxQueryLength}
            data-analytics-event="search_used"
            disabled={!stars.ready}
            value={f.query}
            onChange={(e) => set({ query: e.target.value })}
            placeholder={t("market.searchPlaceholder")}
          />
        </label>
        <label>
          <span>{en ? "Card year" : "发行年份"}</span>
          <select
            disabled={!stars.ready}
            value={f.year}
            onChange={(e) => set({ year: e.target.value })}
          >
            <option value="all">{t("market.allYears")}</option>
            {data.years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </label>
        <label>
          <span>{t("market.brand")}</span>
          <select
            disabled={!stars.ready}
            value={f.brand}
            onChange={(e) => set({ brand: e.target.value })}
          >
            <option value="all">{t("market.allBrands")}</option>
            {data.brands.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
        <label>
          <span>{en ? "Roster team" : "名单球队"}</span>
          <select
            disabled={!stars.ready}
            value={f.team}
            onChange={(e) => set({ team: e.target.value })}
          >
            <option value="all">{en ? "All teams" : "全部球队"}</option>
            {data.teams.map((team) => (
              <option key={team.id} value={team.abbreviation}>
                {team.abbreviation} · {displayTeamName(team, locale)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          aria-expanded={advanced}
          disabled={!stars.ready}
          aria-controls="market-advanced"
          onClick={() => setAdvanced(!advanced)}
        >
          <SlidersHorizontal size={15} aria-hidden />
          {t("market.filter")}
          {advancedCount ? " · " + advancedCount : ""}
        </button>
      </div>
      <div id="market-advanced" className={styles.advanced} hidden={!advanced}>
        <label>
          <span>{t("market.dataSource")}</span>
          <select
            disabled={!stars.ready}
            value={f.source}
            onChange={(e) => set({ source: e.target.value })}
          >
            <option value="all">{t("market.all")}</option>
            {data.sources.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          <span>{en ? "Draft year" : "选秀年份"}</span>
          <select
            disabled={!stars.ready}
            value={f.draftYear}
            onChange={(e) => set({ draftYear: e.target.value })}
          >
            <option value="all">{t("market.allYears")}</option>
            {data.drafts.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </label>
        <label>
          <span>{t("market.riskLevel")}</span>
          <select
            disabled={!stars.ready}
            value={f.risk}
            onChange={(e) => set({ risk: e.target.value })}
          >
            <option value="all">{t("market.all")}</option>
            <option value="low">{t("market.low")}</option>
            <option value="medium">{t("market.medium")}</option>
            <option value="high">{t("market.high")}</option>
          </select>
        </label>
        <button
          type="button"
          disabled={!stars.ready}
          aria-pressed={f.onlySales}
          onClick={() => set({ onlySales: !f.onlySales })}
        >
          {t("market.withSales")}
        </button>
        <button
          type="button"
          disabled={!stars.ready}
          aria-pressed={f.highLiquidity}
          onClick={() => set({ highLiquidity: !f.highLiquidity })}
        >
          {t("market.highLiquidity")}
        </button>
      </div>
      <div
        className={styles.chips}
        role="group"
        aria-label={t("market.quickFilters")}
      >
        <div className={styles.kinds}>
          {cardKinds.map((kind, i) => (
            <button
              type="button"
              key={kind}
              disabled={!stars.ready}
              aria-pressed={f.kind === kind}
              onClick={() => set({ kind: f.kind === kind ? "all" : kind })}
            >
              {kindNames[i]}
            </button>
          ))}
        </div>
        <select
          disabled={!stars.ready}
          aria-label={t("market.cohort")}
          value={f.cohort}
          onChange={(e) => set({ cohort: e.target.value })}
        >
          <option value="all">{t("market.allCohorts")}</option>
          <option value="core_rookie">{t("market.coreRookie")}</option>
          <option value="recent_rookie">{t("market.recentRookie")}</option>
          <option value="young_core">{t("market.youngCore")}</option>
          <option value="prime">{t("market.prime")}</option>
          <option value="veteran">{t("market.veteran")}</option>
          <option value="retired_legend">{t("market.retiredLegend")}</option>
        </select>
        <select
          disabled={!stars.ready}
          aria-label={t("market.priceRange")}
          value={f.price}
          onChange={(e) => set({ price: e.target.value })}
        >
          <option value="all">{t("market.allPrices")}</option>
          <option value="under1k">
            {unit} &lt; {low}
          </option>
          <option value="1k5k">
            {unit} {low} – {high}
          </option>
          <option value="over5k">
            {unit} &gt; {high}
          </option>
        </select>
        {!!filtered.length && (!!active.length || onlyStars) && (
          <button
            type="button"
            className={styles.reset}
            disabled={!stars.ready}
            onClick={reset}
          >
            {t("market.clearFilters")}
          </button>
        )}
      </div>
      <div className={styles.results} id="recent-sales">
        <div aria-live="polite">
          <strong data-testid="market-result-count">{filtered.length}</strong>
          <span data-testid="photo-coverage">
            {en
              ? " cards · " + playerCount + " players"
              : " 张卡 · " + playerCount + " 位球员"}
            <span>
              {en
                ? " · " + photoCount + " photos"
                : " · " + photoCount + " 张实物图"}
            </span>
          </span>
        </div>
        <div className={styles.sort}>
          <select
            disabled={!stars.ready}
            aria-label={en ? "Sort cards" : "卡片排序"}
            value={f.sort}
            onChange={(e) => set({ sort: e.target.value as Filters["sort"] })}
          >
            {sortOptions.map((s, i) => (
              <option value={s} key={s}>
                {orderNames[i]}
              </option>
            ))}
          </select>
          <div
            className={styles.switch}
            role="group"
            aria-label={t("market.displayMode")}
          >
            {(["gallery", "table"] as View[]).map((mode) => (
              <button
                type="button"
                key={mode}
                disabled={!stars.ready}
                aria-pressed={view === mode}
                onClick={() => writeState({ view: mode })}
                aria-label={
                  mode === "gallery"
                    ? t("market.galleryView")
                    : t("market.tableView")
                }
              >
                {mode === "gallery" ? (
                  <Grid2X2 size={16} />
                ) : (
                  <List size={18} />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
      {onlyStars && (
        <small>
          {en
            ? "Local stars stay in this browser. Shared links only include filters and compared cards."
            : "本机星标仅保存在此浏览器。分享链接只包含公开筛选条件和对比卡片。"}{" "}
          <Link
            style={{ color: "var(--focus)" }}
            prefetch={false}
            href="/market/backup"
          >
            {en ? "Back up or restore" : "备份或恢复"} →
          </Link>
        </small>
      )}
      {f.scope !== "photos" && (
        <p className={styles.demo}>
          {en
            ? "All displayed amounts and price changes are demo examples."
            : "页面金额和涨跌幅均为演示样本。"}
        </p>
      )}
      {waiting.length > 0 && (
        <section
          className={styles.waiting}
          aria-labelledby="awaiting-title"
          data-testid="awaiting-players"
        >
          <h2 id="awaiting-title">
            {en ? "Awaiting a card photo" : "待补实物图"} · {waiting.length}
          </h2>
          <p>
            {waiting.some((player) => player.number)
              ? en
                ? "Open a player to check the source. These leads are excluded from the photo count."
                : "点击球员查看卡号出处。以下线索暂不计入实物图数量。"
              : en
                ? "Player profiles are available. No card number has been confirmed yet."
                : "暂未查到可靠卡号，可以先查看球员资料。"}
          </p>
          <div>
            {waiting.map((p) => (
              <Link key={p.id} prefetch={false} href={playerLeadHref(p)}>
                <span>
                  <b>{displayPlayerName(p, locale)}</b>
                  {p.number && (
                    <span className={styles.number}> · #{p.number}</span>
                  )}
                  <small>
                    {en ? "Roster" : "名单"} · {p.team}
                    {p.cardTeam && (
                      <>
                        {"　"}
                        {en ? "Checklist" : "卡片目录"} · {p.cardTeam}
                      </>
                    )}
                  </small>
                </span>
                <ArrowUpRight size={16} aria-hidden />
              </Link>
            ))}
          </div>
          {!filtered.length && (
            <button type="button" disabled={!stars.ready} onClick={reset}>
              {t("market.clearFilters")}
            </button>
          )}
        </section>
      )}
      {!filtered.length && !waiting.length && (
        <div className={styles.empty}>
          <Search aria-hidden size={24} />
          <b>{t("market.noMatch")}</b>
          <span>
            {onlyStars && !watched.size
              ? en
                ? "Use the star on a card to save it here."
                : "点击卡片下方的星标即可在这里查看。"
              : f.price !== "all"
                ? en
                  ? "Cards without a recorded price are excluded from price filters."
                  : "没有可用价格的卡片不会计入价格筛选。"
                : f.onlySales || f.highLiquidity || f.risk !== "all"
                  ? en
                    ? "Photos do not establish sales, risk or liquidity. Try the demo tab for examples."
                    : "实物图不能证明成交、风险或流动性，可在演示样本中体验。"
                  : t("market.tryAgain")}
          </span>
          <button type="button" disabled={!stars.ready} onClick={reset}>
            {t("market.clearFilters")}
          </button>
        </div>
      )}
      {!!filtered.length &&
        (view === "gallery" ? (
          <div className={styles.gallery} data-testid="market-gallery">
            {products}
          </div>
        ) : (
          <div
            className={styles.tableWrap}
            role="region"
            aria-label={t("market.tableView")}
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th>{t("market.card")}</th>
                  <th>{en ? "Grade" : "评级"}</th>
                  <th>{t("market.dataSource")}</th>
                  <th>{t("market.latestSale")}</th>
                  <th>{t("market.thirtyDay")}</th>
                  <th>{t("market.samples")}</th>
                  <th>{t("market.liquidity")}</th>
                  <th>{en ? "Actions" : "操作"}</th>
                </tr>
              </thead>
              <tbody>{products}</tbody>
            </table>
          </div>
        ))}
      <MarketComparison
        cards={chosen}
        toggle={select}
        href={href}
        clear={() => writeState({ selected: [] })}
      />
      <div className={styles.end}>
        <Link href="/methodology#metrics">{t("market.readMethodology")}</Link>
        <a href="#market-search">
          {en ? "Back to filters" : "返回筛选"}
          <ArrowUp size={14} />
        </a>
      </div>
    </section>
  );
}
