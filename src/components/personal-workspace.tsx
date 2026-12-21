"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  Eye,
  EyeOff,
  Plus,
  Search,
  Trash2,
  X,
  ArrowUpRight,
  Layers,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useI18n } from "@/i18n/client";
import { useCurrency } from "./currency-switcher";
import type { Currency } from "@/config/product";
import { matchesCardQuery } from "@/lib/market-browser";
import {
  getPayload,
  loadWorkspace,
  removeEntry,
  saveEntry,
  WorkspaceError,
  formatAmount,
  priceRule,
  workspacePaths,
  type WorkspaceFailure,
  type WorkspaceMode,
  type CardOption,
  type Entry,
} from "@/lib/collector-workspace";
import styles from "./collector-space.module.css";

type Props = {
  mode: WorkspaceMode;
  options: CardOption[];
  initialCardId?: string;
} & (
  | { practice: true; accountId?: never }
  | { practice?: false; accountId: string }
);
const noopSubscribe = () => () => {};
const notices: Record<WorkspaceFailure, [string, string]> = {
  signedOut: [
    "账号状态已变化。请重新登录后再查看。",
    "Your session changed. Please sign in again.",
  ],
  load: [
    "暂时无法读取记录，请重试。",
    "Could not load your records. Please retry.",
  ],
  invalid: [
    "请选好卡片，检查数量和金额。金额最多保留两位小数，提醒价格须大于零。",
    "Check the card, quantity and amount. Use up to two decimal places and a positive alert threshold.",
  ],
  write: [
    "无法确认保存结果。请重新加载记录后再试。",
    "Save could not be confirmed. Reload your records before retrying.",
  ],
  duplicate: ["记录已存在，未重复添加。", "That entry already exists."],
  delete: [
    "无法确认是否删除。请重新加载记录。",
    "Deletion could not be confirmed. Please reload your records.",
  ],
};

function CardThumb({ card, en }: { card: CardOption; en: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!card.photo || failed)
    return (
      <span className={styles.missing}>
        {card.demo
          ? en
            ? "Demo"
            : "演示"
          : en
            ? "Photo unavailable"
            : "卡图暂不可用"}
      </span>
    );
  // Keep the reviewed source and full aspect ratio. Never send the page URL to a photo host.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt=""
      src={card.photo}
      width={88}
      height={126}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      ref={(image) => {
        if (image?.complete && !image.naturalWidth) setFailed(true);
      }}
    />
  );
}

export function PersonalWorkspace(props: Props) {
  const { mode, practice, accountId } = props;
  const en = useI18n().locale === "en";
  const client = useMemo(
    () => (practice ? null : createSupabaseBrowserClient()),
    [practice],
  );
  const [expired, setExpired] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!client || practice) return;
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || session?.user.id !== accountId)
        setExpired(true);
    });
    return () => data.subscription.unsubscribe();
  }, [accountId, client, practice]);
  if (!practice && (!client || expired))
    return (
      <div className={styles.notice} role="alert">
        {notices.signedOut[en ? 1 : 0]}
        <a
          href={
            "/login?returnTo=" +
            encodeURIComponent(
              workspacePaths[mode] +
                (props.initialCardId
                  ? "?card=" + encodeURIComponent(props.initialCardId)
                  : ""),
            )
          }
        >
          {en ? "Sign in" : "重新登录"} →
        </a>
      </div>
    );
  return (
    <Editor
      key={retry}
      {...props}
      client={client}
      onRetry={() => setRetry((i) => i + 1)}
    />
  );
}

function Editor({
  mode,
  initialCardId,
  options,
  client,
  practice,
  accountId,
  onRetry,
}: Props & { client: SupabaseClient | null; onRetry: () => void }) {
  const en = useI18n().locale === "en";
  const ready = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const { currency } = useCurrency();
  const physical = mode === "portfolio" || mode === "collection";
  const [entries, setEntries] = useState<Entry[]>([]);
  const [folder, setFolder] = useState<string | null>(null);
  const [loading, setLoading] = useState(!practice);
  const [failure, setFailure] = useState<WorkspaceFailure>();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const lock = useRef(false);
  const [show, setShow] = useState(false);
  const [pending, setPending] = useState<Entry>();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const find = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const index = useMemo(
    () => new Map(options.map((opt) => [opt.id, opt])),
    [options],
  );
  const results = useMemo(
    () => (query.trim() ? options.filter(matchesCardQuery(query)) : options),
    [options, query],
  );
  const [chosen, setChosen] = useState(initialCardId ?? "");
  const picked =
    results.find((c) => c.id === chosen) ??
    (results.length === 1 ? results[0] : undefined);
  const [qty, setQty] = useState("1");
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<Currency>();
  const original = physical ? (unit ?? currency) : "CNY";
  const duplicate =
    mode === "watchlist" &&
    entries.some((entry) => entry.card_id === picked?.id);
  const interrupted = failure === "signedOut" || failure === "load";
  const uncertain = failure === "write" || failure === "delete";
  const blocked = !ready || loading || busy || uncertain || interrupted;
  const submitLabel = practice
    ? en
      ? "Add trial entry"
      : "添加试用记录"
    : mode === "alerts"
      ? en
        ? "Save rule"
        : "保存规则"
      : en
        ? "Add entry"
        : "添加记录";
  const labels = {
    portfolio: en ? "Portfolio" : "持仓明细",
    collection: en ? "Collection" : "收藏记录",
    alerts: en ? "Rules" : "提醒规则",
    watchlist: en ? "Watchlist" : "关注记录",
  };

  useEffect(() => {
    if (practice || !client) return;
    let active = true;
    void loadWorkspace(client, accountId, mode)
      .then((data) => {
        if (active) {
          setEntries(data.entries);
          setFolder(data.collectionId);
        }
      })
      .catch((error) => {
        if (active)
          setFailure(error instanceof WorkspaceError ? error.code : "load");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accountId, mode, client, practice]);

  function choose(id: string) {
    setChosen(id);
    setStatus("");
    if (!uncertain && !interrupted) setFailure(undefined);
  }
  async function change(remove?: Entry) {
    if (blocked || lock.current || (!remove && (!picked || duplicate))) return;
    lock.current = true;
    setBusy(true);
    setFailure(undefined);
    setStatus("");
    try {
      if (remove) {
        if (!practice) {
          if (!client) throw new WorkspaceError("signedOut");
          await removeEntry(client, accountId, mode, remove.id);
        }
        setEntries((prev) => prev.filter((e) => e.id !== remove.id));
        setStatus(en ? "Entry removed." : "已删除这条记录。");
      } else {
        const draft = {
          cardId: picked?.id ?? "",
          quantity: qty,
          amount: amount.trim(),
          currency: original,
        };
        let entry: Entry;
        if (practice) {
          entry = {
            ...getPayload(mode, draft, options),
            id: crypto.randomUUID(),
          };
        } else {
          if (!client) throw new WorkspaceError("signedOut");
          const res = await saveEntry(
            client,
            accountId,
            mode,
            draft,
            options,
            folder,
          );
          entry = res.entry;
          setFolder(res.collectionId);
        }
        setEntries((prev) => [entry, ...prev]);
        setQty("1");
        setAmount("");
        setChosen("");
        setQuery("");
        setStatus(
          practice
            ? en
              ? "Added to this trial."
              : "已添加到本次试用。"
            : en
              ? "Saved to your account."
              : "已保存到当前账号。",
        );
      }
    } catch (error) {
      setFailure(
        error instanceof WorkspaceError
          ? error.code
          : remove
            ? "delete"
            : "write",
      );
    } finally {
      if (remove) {
        dialog.current?.close();
        setPending(undefined);
      }
      setBusy(false);
      lock.current = false;
    }
  }

  function details(entry: Entry) {
    if (!show) return "••••";
    if (physical)
      return (
        (en ? "Qty " : "数量 ") +
        (entry.quantity ?? "–") +
        " · " +
        (en ? "Unit cost " : "买入单价 ") +
        formatAmount(entry.purchase_price, entry.purchase_currency, en)
      );
    if (mode === "watchlist")
      return (
        (en ? "Target " : "目标价 ") +
        formatAmount(entry.target_price, "CNY", en)
      );
    return (
      priceRule(entry, en) +
      " · " +
      (entry.enabled ? (en ? "Enabled" : "已启用") : en ? "Paused" : "已暂停")
    );
  }

  if (interrupted)
    return (
      <section className={styles.notice} role="alert">
        {notices[failure][en ? 1 : 0]}
        {failure === "signedOut" ? (
          <a
            href={"/login?returnTo=" + encodeURIComponent(workspacePaths[mode])}
          >
            {en ? "Sign in" : "重新登录"} →
          </a>
        ) : (
          <button type="button" onClick={onRetry}>
            {en ? "Retry" : "重试"}
          </button>
        )}
      </section>
    );

  return (
    <div className={styles.layout} data-clarity-mask="true">
      <form
        className={styles.panel}
        aria-label={submitLabel}
        id="add-holding"
        onSubmit={(event) => {
          event.preventDefault();
          void change();
        }}
      >
        <h2>{en ? "Choose a card" : "选择卡片"}</h2>
        <fieldset disabled={blocked}>
          <label htmlFor="collection-query">
            {en ? "Find a card" : "搜索卡片"}
          </label>
          <div className={styles.search}>
            <Search size={16} aria-hidden />
            <input
              id="collection-query"
              autoComplete="off"
              ref={find}
              type="search"
              placeholder={en ? "Player, set or #number" : "球员、系列或 #卡号"}
              value={query}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.preventDefault();
              }}
              onChange={(event) => {
                setQuery(event.target.value);
                choose("");
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  choose("");
                  find.current?.focus();
                }}
                aria-label={en ? "Clear search" : "清空搜索"}
              >
                <X size={16} aria-hidden />
              </button>
            )}
          </div>
          <div className={styles.results}>
            <label htmlFor="collection-card">{en ? "Card" : "卡片"}</label>
            <small role="status">
              {en ? results.length + " matches" : results.length + " 张匹配"}
            </small>
          </div>
          <select
            id="collection-card"
            value={picked?.id ?? ""}
            required
            disabled={!results.length}
            onChange={(event) => choose(event.target.value)}
          >
            <option value="" disabled>
              {!results.length
                ? en
                  ? "No matches. Try another name."
                  : "没有匹配，试试其他名字。"
                : en
                  ? "Select a card"
                  : "请选择一张卡"}
            </option>
            {results.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          {picked ? (
            <Link
              className={styles.preview}
              prefetch={false}
              href={"/cards/" + encodeURIComponent(picked.id)}
            >
              <CardThumb key={picked.id} card={picked} en={en} />
              <span>
                {picked.label}
                <small>
                  {en ? "View card details" : "查看卡片详情"}{" "}
                  <ArrowUpRight size={14} aria-hidden />
                </small>
              </span>
            </Link>
          ) : (
            <p className={styles.hint}>
              {en
                ? "Try SGA or Wemby. Check the set, number and grade before adding."
                : "试试 SGA 或文班亚马，添加前请核对系列、卡号和评级。"}
            </p>
          )}
          <div className={physical ? styles.amounts : undefined}>
            {physical && (
              <label>
                {en ? "Quantity" : "数量"}
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  autoComplete="off"
                  maxLength={10}
                  value={qty}
                  onChange={(event) => setQty(event.target.value)}
                />
              </label>
            )}
            {physical && (
              <label>
                {en ? "Currency" : "币种"}
                <select
                  value={original}
                  onChange={(event) => setUnit(event.target.value as Currency)}
                >
                  {["CNY", "HKD", "USD"].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {physical
                ? en
                  ? "Unit cost"
                  : "买入单价"
                : mode === "watchlist"
                  ? en
                    ? "Target · CNY"
                    : "目标价 · CNY"
                  : en
                    ? "Below · CNY"
                    : "低于此价 · CNY"}
              {(mode === "collection" || mode === "watchlist") &&
                (en ? " (optional)" : "（选填）")}
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={amount}
                maxLength={15}
                placeholder="0.00"
                required={mode === "portfolio" || mode === "alerts"}
                onChange={(event) => {
                  if (physical) setUnit(original);
                  setAmount(event.target.value);
                }}
              />
            </label>
          </div>
          {!physical && (
            <small>
              {en
                ? "Targets are in CNY. Saved rules do not send notifications."
                : "目标价按人民币记录。保存规则不会发送通知。"}
            </small>
          )}
          {duplicate && (
            <p className={styles.hint}>
              {en ? "You already watch this card." : "你已关注这张卡。"}
            </p>
          )}
          <button
            className={styles.submit}
            disabled={!picked || duplicate || blocked}
            type="submit"
          >
            <Plus aria-hidden size={16} />
            {busy && !pending ? (en ? "Adding…" : "添加中…") : submitLabel}
          </button>
        </fieldset>
        {failure ? (
          <div className={styles.notice} role="alert">
            {notices[failure][en ? 1 : 0]}
            {uncertain && (
              <button type="button" onClick={onRetry}>
                {en ? "Reload" : "重新加载"}
              </button>
            )}
          </div>
        ) : (
          <div role="status" className={styles.status}>
            {status}
          </div>
        )}
      </form>
      <section
        className={styles.panel}
        aria-busy={loading}
        aria-labelledby="records-title"
      >
        <div className={styles.listHeading}>
          <h2 id="records-title">
            {practice ? (en ? "Trial entries" : "试用记录") : labels[mode]}
            {!loading && <small>{entries.length}</small>}
          </h2>
          {!!entries.length && (
            <button
              className={styles.reveal}
              type="button"
              aria-pressed={show}
              onClick={() => setShow(!show)}
            >
              {show ? (
                <EyeOff size={15} aria-hidden />
              ) : (
                <Eye size={15} aria-hidden />
              )}
              {show
                ? en
                  ? "Hide figures"
                  : "隐藏数字"
                : en
                  ? "Show figures"
                  : "显示数字"}
            </button>
          )}
        </div>
        {loading ? (
          <p className={styles.empty} role="status">
            {en ? "Loading…" : "正在读取记录…"}
          </p>
        ) : !entries.length ? (
          <div className={styles.empty}>
            <Layers size={28} strokeWidth={1.5} aria-hidden />
            <b>{en ? "No entries yet" : "还没有记录"}</b>
            <p>
              {practice
                ? en
                  ? "Add a card to try the ledger. Refreshing clears all trial entries."
                  : "选一张卡试试记账。刷新页面后，试用记录会清空。"
                : en
                  ? "Choose a card to add your first entry."
                  : "选择一张卡，添加第一条记录。"}
            </p>
          </div>
        ) : (
          <ul className={styles.entries}>
            {entries.map((entry, i) => {
              const card = index.get(entry.card_id);
              return (
                <li key={entry.id}>
                  <div>
                    {card ? (
                      <Link
                        href={"/cards/" + encodeURIComponent(card.id)}
                        prefetch={false}
                      >
                        {card.label}
                      </Link>
                    ) : (
                      <b>
                        {en
                          ? "Outside the current catalogue"
                          : "当前目录外的卡片"}{" "}
                        · {entry.card_id}
                      </b>
                    )}
                    <p>{details(entry)}</p>
                    {card && (
                      <Link
                        className={styles.research}
                        prefetch={false}
                        href={"/analysis?card=" + encodeURIComponent(card.id)}
                      >
                        {en ? "Research" : "查看研究"}{" "}
                        <ArrowUpRight size={14} aria-hidden />
                      </Link>
                    )}
                  </div>
                  <button
                    className={styles.remove}
                    type="button"
                    disabled={blocked}
                    aria-label={(en ? "Remove entry " : "删除记录 ") + (i + 1)}
                    onClick={() => {
                      setPending(entry);
                      dialog.current?.showModal();
                      cancel.current?.focus();
                    }}
                  >
                    <Trash2 size={16} aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="remove-title"
        aria-describedby="remove-identity"
        onClose={() => setPending(undefined)}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <h2 id="remove-title">
          {en ? "Remove this entry?" : "删除这条记录？"}
        </h2>
        <p id="remove-identity">
          {pending && (index.get(pending.card_id)?.label ?? pending.card_id)}
        </p>
        <small>
          {en ? "This action cannot be undone." : "删除后无法恢复。"}
        </small>
        <div>
          <button
            ref={cancel}
            type="button"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            {en ? "Cancel" : "取消"}
          </button>
          <button
            type="button"
            disabled={busy || !pending}
            onClick={() => {
              if (pending) void change(pending);
            }}
          >
            {en ? "Confirm removal" : "确认删除"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
