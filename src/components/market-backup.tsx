"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FileDown, FileUp, Star, ListFilter, Check } from "lucide-react";
import { useI18n } from "@/i18n/client";
import {
  readLocal,
  parseBackup,
  previewLocal,
  mergeLocal,
  maxBackupBytes,
  serializeLocal,
  starsKey,
  viewsKey,
} from "@/lib/market-backup";
import { saveJson } from "@/lib/save-json";
import common from "./collector-space.module.css";
import style from "./collector-tools.module.css";
type Saved = ReturnType<typeof readLocal>;
type Preview = { current: Saved; plan: ReturnType<typeof previewLocal> };
export function MarketBackup({ ids }: { ids: string[] }) {
  const en = useI18n().locale === "en";
  const available = useMemo(() => new Set(ids), [ids]);
  const file = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState<Saved>();
  const [pending, setPending] = useState<Preview>();
  const [reading, setReading] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const inaccessible = en
    ? "Storage is unavailable. Allow browser storage and reload."
    : "无法使用本机存储，请允许浏览器储存数据后刷新。";
  const changed = en
    ? "This browser’s list changed. Choose the file again."
    : "本机内容已变化，请重新选择文件。";
  useEffect(() => {
    function load() {
      try {
        setSaved(readLocal(localStorage));
        setBlocked(false);
      } catch {
        setBlocked(true);
      }
    }
    const timer = window.setTimeout(load, 0);
    function sync(event: StorageEvent) {
      if (event.key && event.key !== viewsKey && event.key !== starsKey) return;
      load();
      setPending(undefined);
      setMessage(changed);
      setError("");
    }
    window.addEventListener("storage", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", sync);
    };
  }, [changed]);

  function download() {
    setMessage("");
    setError("");
    try {
      const current = readLocal(localStorage);
      setSaved(current);
      const text = serializeLocal(current);
      parseBackup(text);
      saveJson("nucleus-market", text);
      setMessage(
        en
          ? "Download requested. Keep the JSON file private."
          : "已请求下载，请妥善保管这个 JSON 文件。",
      );
    } catch {
      setError(
        en
          ? "Download failed. Check browser permissions."
          : "无法下载，请检查浏览器权限。",
      );
    }
  }
  async function preview(input: File) {
    setReading(true);
    setError("");
    setPending(undefined);
    setMessage("");
    try {
      if (!input.size || input.size > maxBackupBytes) throw new Error("size");
      const imported = parseBackup(await input.text());
      const current = readLocal(localStorage);
      setSaved(current);
      setPending({ current, plan: previewLocal(current, imported, available) });
    } catch {
      setError(
        en
          ? "Choose a valid Nucleus market backup up to 256 KB. Account exports are not supported."
          : "请选择 256 KB 以内的本机行情备份，不支持账号导出文件。",
      );
    } finally {
      setReading(false);
    }
  }
  function apply() {
    if (!pending) return;
    try {
      mergeLocal(localStorage, pending.current, pending.plan);
      setSaved(pending.plan.combined);
      setMessage(
        en
          ? "Added to this browser. Return to the market to view your changes."
          : "已合并到本机，返回行情即可查看。",
      );
    } catch (err) {
      setError(
        err instanceof Error && err.message === "changed"
          ? changed
          : en
            ? "Could not save. Check browser storage."
            : "无法保存，请检查浏览器存储。",
      );
    } finally {
      setPending(undefined);
    }
  }
  const { stars, views } = saved ?? { stars: [], views: [] };
  const canApply =
    pending && pending.plan.addedStars + pending.plan.addedViews > 0;
  return (
    <>
      <div className={common.layout}>
        <section className={common.panel}>
          <h2>{en ? "On this browser" : "当前浏览器"}</h2>
          <div className={style.counts}>
            <div>
              <span>
                <Star size={16} aria-hidden />
                {en ? "Starred cards" : "本机星标"}
              </span>
              <strong>{saved ? stars.length : "–"}</strong>
            </div>
            <div>
              <span>
                <ListFilter size={16} aria-hidden />
                {en ? "Saved filters" : "筛选视图"}
              </span>
              <strong>
                {saved ? views.length : "–"} <small>/ 8</small>
              </strong>
            </div>
          </div>
          <p className={style.text}>
            {en
              ? "The file contains card IDs, saved search terms and filter names. It excludes your account and purchase records."
              : "文件含卡片编号、已保存的搜索条件与视图名称，不含账号或买入记录。"}
          </p>
          <button
            disabled={
              !saved || blocked || reading || (!stars.length && !views.length)
            }
            type="button"
            className={style.primary}
            onClick={download}
          >
            <FileDown size={17} aria-hidden />
            {en ? "Download local backup" : "下载本机备份"}
          </button>
          {saved && !stars.length && !views.length && (
            <p className={style.sub}>
              {en
                ? "Star a card or save a filter in the market first."
                : "先在行情里标星一张卡，或保存一组筛选。"}
            </p>
          )}
        </section>
        <section className={common.panel}>
          <h2>{en ? "Restore from a backup" : "从备份恢复"}</h2>
          <p className={style.text}>
            {en
              ? "Preview before merging. Existing items stay. Duplicates, unavailable cards and filters over the eight-view limit are skipped."
              : "先预览，再确认合并。保留本机已有内容，跳过重复项、目录外卡片和超出 8 组上限的筛选。"}
          </p>
          <input
            type="file"
            hidden
            ref={file}
            accept=".json,application/json"
            aria-label={en ? "Market backup file" : "行情备份文件"}
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              if (f) void preview(f);
            }}
          />
          <button
            type="button"
            className={style.secondary}
            disabled={!saved || blocked || reading}
            onClick={() => file.current?.click()}
          >
            <FileUp size={17} aria-hidden />
            {reading
              ? en
                ? "Reading…"
                : "读取中…"
              : en
                ? "Choose JSON file"
                : "选择 JSON 备份"}
          </button>
          {pending && (
            <div className={style.summary}>
              <strong>{en ? "Merge preview" : "合并预览"}</strong>
              <p role="status">
                {en
                  ? "New stars " +
                    pending.plan.addedStars +
                    " · New filters " +
                    pending.plan.addedViews +
                    " · Skipped " +
                    pending.plan.skipped
                  : "新增星标 " +
                    pending.plan.addedStars +
                    " · 新增筛选 " +
                    pending.plan.addedViews +
                    " · 跳过 " +
                    pending.plan.skipped}
              </p>
              {pending.plan.addedViews > 0 && (
                <ul>
                  {pending.plan.combined.views
                    .slice(pending.current.views.length)
                    .map((v) => (
                      <li key={v.id}>{v.name}</li>
                    ))}
                </ul>
              )}
              <div>
                <button
                  type="button"
                  className={style.subtle}
                  onClick={() => setPending(undefined)}
                >
                  {en ? "Cancel" : "取消"}
                </button>
                <button
                  type="button"
                  className={style.primary}
                  disabled={!canApply || blocked}
                  onClick={apply}
                >
                  <Check size={16} aria-hidden />
                  {en ? "Confirm merge" : "确认合并"}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
      {blocked || error ? (
        <p className={style.message} role="alert">
          {blocked ? inaccessible : error}
        </p>
      ) : (
        <p className={style.message} role="status">
          {message}
        </p>
      )}
    </>
  );
}
