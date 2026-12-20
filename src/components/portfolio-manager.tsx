"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import type { Card, Player, PortfolioItem } from "@/types/domain";
import { portfolioItemValue } from "@/lib/market-math";
import { getPlayerCohortLabel } from "@/lib/player-cohorts";
import { PlayerCohortBadges } from "@/components/player-cohort-badges";
import { Eye, EyeOff } from "lucide-react";

type JoinedCard = Pick<
  Card,
  | "id"
  | "releaseYear"
  | "productLine"
  | "cardNumber"
  | "latestSaleCny"
  | "demo"
  | "riskLevel"
  | "brand"
> & { player: Player };
const portfolioStorageKey = "nucleus-portfolio";
const portfolioChangedEvent = "nucleus-portfolio-change";

function useLocalPortfolio(seed: PortfolioItem[]) {
  const [temporary, setTemporary] = useState<PortfolioItem[] | null>(null);
  const seedSnapshot = useMemo(() => JSON.stringify(seed), [seed]);
  const subscribe = useCallback((onStoreChange: () => void) => {
    window.addEventListener("storage", onStoreChange);
    window.addEventListener(portfolioChangedEvent, onStoreChange);
    return () => {
      window.removeEventListener("storage", onStoreChange);
      window.removeEventListener(portfolioChangedEvent, onStoreChange);
    };
  }, []);
  const getSnapshot = useCallback(() => {
    try {
      return window.localStorage.getItem(portfolioStorageKey) ?? seedSnapshot;
    } catch {
      return seedSnapshot;
    }
  }, [seedSnapshot]);
  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => seedSnapshot,
  );
  const items = useMemo(() => {
    try {
      const value: unknown = JSON.parse(snapshot);
      if (
        !Array.isArray(value) ||
        value.some(
          (item) =>
            !item ||
            typeof item.cardId !== "string" ||
            !Number.isFinite(item.quantity) ||
            !Number.isFinite(item.purchasePrice),
        )
      )
        return seed;
      return value as PortfolioItem[];
    } catch {
      return seed;
    }
  }, [seed, snapshot]);
  const setItems = useCallback(
    (
      next: PortfolioItem[] | ((current: PortfolioItem[]) => PortfolioItem[]),
    ) => {
      const value =
        typeof next === "function" ? next(temporary ?? items) : next;
      try {
        window.localStorage.setItem(portfolioStorageKey, JSON.stringify(value));
        setTemporary(null);
        window.dispatchEvent(new Event(portfolioChangedEvent));
      } catch {
        setTemporary(value);
      }
    },
    [items, temporary],
  );
  return [temporary ?? items, setItems, temporary !== null] as const;
}

export function PortfolioManager({
  seed,
  cards,
  initialCardId,
}: {
  initialCardId?: string;
  seed: PortfolioItem[];
  cards: JoinedCard[];
}) {
  const [items, setItems, temporary] = useLocalPortfolio(seed);
  const [editing, setEditing] = useState<string | null>(null);
  const [valuesVisible, setValuesVisible] = useState(false);
  const [form, setForm] = useState({
    cardId: initialCardId ?? cards[0]?.id ?? "",
    quantity: "1",
    purchasePrice: "",
    purchaseDate: new Date().toISOString().slice(0, 10),
    platform: "卡展线下",
    isPublic: false,
  });

  const byId = useMemo(
    () => new Map(cards.map((card) => [card.id, card])),
    [cards],
  );
  const totals = useMemo(
    () =>
      items.reduce(
        (sum, item) => {
          const card = byId.get(item.cardId);
          const value = portfolioItemValue(item, card?.latestSaleCny);
          return {
            cost: sum.cost + value.cost,
            current: sum.current + (value.current ?? 0),
            pricedCost:
              sum.pricedCost + (value.current === null ? 0 : value.cost),
            priced: sum.priced + Number(value.current !== null),
          };
        },
        { cost: 0, current: 0, pricedCost: 0, priced: 0 },
      ),
    [items, byId],
  );
  const profit = totals.current - totals.pricedCost;
  const riskItems = items.filter((item) => byId.get(item.cardId)?.demo);
  const highRisk = riskItems.filter(
    (item) => byId.get(item.cardId)?.riskLevel === "high",
  ).length;
  const brands = new Map<string, number>();
  const playerCounts = new Map<string, number>();
  for (const item of items) {
    const card = byId.get(item.cardId);
    if (!card) continue;
    brands.set(card.brand, (brands.get(card.brand) ?? 0) + item.quantity);
    playerCounts.set(
      card.player.name,
      (playerCounts.get(card.player.name) ?? 0) + item.quantity,
    );
  }
  const quantity = [...brands.values()].reduce((sum, v) => sum + v, 0);
  const topPlayer = [...playerCounts].sort((a, b) => b[1] - a[1])[0];
  const portfolioCurrentValue = totals.current;
  const cohortDistribution = useMemo(() => {
    const values = new Map<string, { label: string; value: number }>();
    items.forEach((item) => {
      const card = byId.get(item.cardId);
      if (!card) return;
      const value = portfolioItemValue(item, card.latestSaleCny).current;
      if (value === null) return;
      const existing = values.get(card.player.cohort);
      values.set(card.player.cohort, {
        label: getPlayerCohortLabel(card.player),
        value: (existing?.value ?? 0) + value,
      });
    });
    return [...values.entries()]
      .map(([key, row]) => ({
        key,
        ...row,
        share: portfolioCurrentValue
          ? Math.round((row.value / portfolioCurrentValue) * 100)
          : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [byId, items, portfolioCurrentValue]);
  const coreShare = cohortDistribution
    .filter((item) => item.key === "core_rookie")
    .reduce((sum, item) => sum + item.share, 0);
  const recentShare = cohortDistribution
    .filter((item) => item.key === "recent_rookie")
    .reduce((sum, item) => sum + item.share, 0);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const next: PortfolioItem = {
      id: editing ?? `holding-${Date.now()}`,
      cardId: form.cardId,
      quantity: Number(form.quantity),
      purchasePrice: Number(form.purchasePrice),
      purchaseCurrency: "CNY",
      purchaseDate: form.purchaseDate,
      platform: form.platform,
      fees: 0,
      shipping: 0,
      tax: 0,
      gradingCost: 0,
      note: "",
      isPublic: form.isPublic,
    };
    setItems((current) =>
      editing
        ? current.map((item) => (item.id === editing ? next : item))
        : [...current, next],
    );
    setEditing(null);
    setForm((current) => ({
      ...current,
      quantity: "1",
      purchasePrice: "",
      isPublic: false,
    }));
  }
  function edit(item: PortfolioItem) {
    setEditing(item.id);
    setForm({
      cardId: item.cardId,
      quantity: String(item.quantity),
      purchasePrice: String(item.purchasePrice),
      purchaseDate: item.purchaseDate,
      platform: item.platform,
      isPublic: item.isPublic,
    });
  }

  return (
    <>
      {temporary && (
        <p role="status" className="source-note">
          浏览器未能保存持仓，当前改动只在本页有效。
        </p>
      )}
      <section className="portfolio-metrics terminal-portfolio-metrics">
        <button
          className="values-toggle"
          type="button"
          onClick={() => setValuesVisible((value) => !value)}
          aria-label={valuesVisible ? "隐藏资产数字" : "显示资产数字"}
        >
          {valuesVisible ? <EyeOff size={14} /> : <Eye size={14} />}{" "}
          {valuesVisible ? "隐藏数字" : "显示数字"}
        </button>
        <div>
          <span>总投入</span>
          <b>{valuesVisible ? "¥" + totals.cost.toLocaleString() : "***"}</b>
          <small>含费用和成本</small>
        </div>
        <div>
          <span>当前估值</span>
          <b>
            {valuesVisible
              ? totals.priced
                ? "¥" + totals.current.toLocaleString()
                : "—"
              : "***"}
          </b>
          <small>
            仅含有参考价的 {totals.priced}/{items.length} 项
          </small>
        </div>
        <div>
          <span>未实现盈亏</span>
          <b
            className={
              valuesVisible && totals.priced
                ? profit >= 0
                  ? "up"
                  : "down"
                : ""
            }
          >
            {valuesVisible
              ? totals.priced
                ? (profit >= 0 ? "+" : "−") +
                  "¥" +
                  Math.abs(profit).toLocaleString()
                : "—"
              : "***"}
          </b>
          <small>
            {valuesVisible && totals.pricedCost
              ? `${((profit / totals.pricedCost) * 100).toFixed(1)}%`
              : "未估值部分不计入"}
          </small>
        </div>
        <div>
          <span>高风险占比</span>
          <b>
            {riskItems.length
              ? Math.round((highRisk / riskItems.length) * 100) + "%"
              : "—"}
          </b>
          <small>仅按有演示风险指标的条目计</small>
        </div>
      </section>
      <section
        className="data-panel cohort-allocation"
        data-testid="cohort-allocation"
      >
        <div className="section-heading">
          <div>
            <span className="section-kicker">PLAYER COHORT ALLOCATION</span>
            <h2>持仓球员代际分布</h2>
          </div>
          <small>
            2025/2026 核心新秀 {coreShare}% · 2020—2024 近年新秀 {recentShare}%
          </small>
        </div>
        <div className="cohort-allocation-grid">
          {cohortDistribution.map((item) => (
            <article key={item.key}>
              <div>
                <span>{item.label}</span>
                <b>{item.share}%</b>
              </div>
              <i>
                <span style={{ width: `${item.share}%` }} />
              </i>
              <small>
                估值 {valuesVisible ? "¥" + item.value.toLocaleString() : "***"}
              </small>
            </article>
          ))}
          {!cohortDistribution.length && (
            <div className="empty-state">暂无持仓代际数据</div>
          )}
        </div>
      </section>
      <section className="portfolio-layout">
        <div className="data-panel">
          <div className="section-heading">
            <div>
              <span className="section-kicker">HOLDINGS</span>
              <h2>我的持仓</h2>
            </div>
            <small>{items.length} 个条目 · 仅存于当前浏览器</small>
          </div>
          <div className="holding-list">
            {items.map((item) => {
              const card = byId.get(item.cardId);
              if (!card) return null;
              const value = portfolioItemValue(item, card.latestSaleCny);
              return (
                <article className="holding-row" key={item.id}>
                  <span className="mini-card">
                    {card.player.name
                      .split(" ")
                      .map((part) => part[0])
                      .join("")}
                  </span>
                  <div>
                    <b>{card.player.name}</b>
                    <small>
                      {card.releaseYear} {card.productLine} · {item.quantity} 张
                    </small>
                    {card.player.draftYear > 0 && (
                      <PlayerCohortBadges player={card.player} compact />
                    )}
                  </div>
                  <div>
                    <span>投入</span>
                    <b>
                      {valuesVisible
                        ? "¥" + value.cost.toLocaleString()
                        : "***"}
                    </b>
                  </div>
                  <div>
                    <span>估值</span>
                    <b>
                      {value.current === null
                        ? "待核价"
                        : valuesVisible
                          ? "¥" + value.current.toLocaleString()
                          : "***"}
                    </b>
                  </div>
                  <div>
                    <span>盈亏</span>
                    <b
                      className={
                        valuesVisible && value.profit !== null
                          ? value.profit >= 0
                            ? "up"
                            : "down"
                          : ""
                      }
                    >
                      {value.profit === null
                        ? "—"
                        : valuesVisible
                          ? (value.profit >= 0 ? "+" : "−") +
                            "¥" +
                            Math.abs(value.profit).toLocaleString()
                          : "***"}
                    </b>
                  </div>
                  <span
                    className={`visibility-badge ${item.isPublic ? "public" : ""}`}
                  >
                    {item.isPublic ? "公开" : "私密"}
                  </span>
                  <div className="row-actions">
                    <button onClick={() => edit(item)}>编辑</button>
                    <button
                      className="danger"
                      onClick={() =>
                        setItems((current) =>
                          current.filter((row) => row.id !== item.id),
                        )
                      }
                    >
                      删除
                    </button>
                  </div>
                </article>
              );
            })}
            {!items.length && (
              <div className="empty-state">
                <b>尚未录入持仓</b>
                <span>使用右侧表单添加第一张卡片。</span>
              </div>
            )}
          </div>
        </div>
        <form
          id="add-holding"
          className="data-panel holding-form"
          onSubmit={submit}
        >
          <div className="section-heading">
            <div>
              <span className="section-kicker">{editing ? "EDIT" : "ADD"}</span>
              <h2>{editing ? "编辑持仓" : "添加持仓"}</h2>
            </div>
          </div>
          <div className="form-body">
            <label>
              <span>卡片</span>
              <select
                required
                value={form.cardId}
                onChange={(event) =>
                  setForm({ ...form, cardId: event.target.value })
                }
              >
                {cards.map((card) => (
                  <option value={card.id} key={card.id}>
                    {card.player.name} · {card.releaseYear} {card.productLine} #
                    {card.cardNumber.replace(/^#+/, "")}
                    {card.demo ? " · 演示" : ""}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-two">
              <label>
                <span>数量</span>
                <input
                  required
                  min="1"
                  type="number"
                  value={form.quantity}
                  onChange={(event) =>
                    setForm({ ...form, quantity: event.target.value })
                  }
                />
              </label>
              <label>
                <span>买入价 CNY</span>
                <input
                  required
                  min="0"
                  type="number"
                  value={form.purchasePrice}
                  onChange={(event) =>
                    setForm({ ...form, purchasePrice: event.target.value })
                  }
                />
              </label>
            </div>
            <label>
              <span>买入日期</span>
              <input
                required
                type="date"
                value={form.purchaseDate}
                onChange={(event) =>
                  setForm({ ...form, purchaseDate: event.target.value })
                }
              />
            </label>
            <label>
              <span>购买平台</span>
              <input
                required
                value={form.platform}
                onChange={(event) =>
                  setForm({ ...form, platform: event.target.value })
                }
              />
            </label>
            <label className="check-label">
              <input
                type="checkbox"
                checked={form.isPublic}
                onChange={(event) =>
                  setForm({ ...form, isPublic: event.target.checked })
                }
              />
              <span>允许在公开收藏主页展示（默认关闭）</span>
            </label>
            <button className="button button-primary" type="submit">
              {editing ? "保存修改" : "添加持仓"}
            </button>
            {editing && (
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setEditing(null)}
              >
                取消编辑
              </button>
            )}
          </div>
        </form>
      </section>
      <section className="concentration-grid">
        <article className="data-panel">
          <h2>品牌集中度</h2>
          <p className="source-note">按持卡张数计算 · 共 {quantity} 张</p>
          {[...brands]
            .sort((a, b) => b[1] - a[1])
            .map(([brand, count]) => (
              <div key={brand}>
                <span>
                  {brand} · {count} 张
                </span>{" "}
                <b>{quantity ? Math.round((count / quantity) * 100) : 0}%</b>
              </div>
            ))}
        </article>
        <article className="data-panel">
          <h2>组合风险</h2>
          {topPlayer && (
            <p>
              单人持卡最多的是 {topPlayer[0]}，共 {topPlayer[1]} 张。
            </p>
          )}
          <p>
            {items.length - totals.priced}{" "}
            项没有参考价，已从估值和盈亏计算中排除。
          </p>
          <small>参考价来自演示数据，代际分布按有价格记录的部分计算。</small>
        </article>
      </section>
    </>
  );
}
