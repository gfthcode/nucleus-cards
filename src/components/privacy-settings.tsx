"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Download, ArrowRight, LockKeyhole, HardDrive } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { useInteractive } from "./use-interactive";
import { saveJson } from "@/lib/save-json";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { verifyOwner, WorkspaceError } from "@/lib/collector-workspace";
import common from "./collector-space.module.css";
import style from "./collector-tools.module.css";

export function PrivacySettings({ accountId }: { accountId?: string }) {
  const en = useI18n().locale === "en";
  const interactive = useInteractive();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);
  const [demo, setDemo] = useState([true, true, true, false, false, false]);
  const [snapshot, setSnapshot] = useState<boolean[]>();
  const modal = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const request = useRef<AbortController | null>(null);
  const client = accountId ? createSupabaseBrowserClient() : null;
  const labels = en
    ? [
        "Nickname",
        "Avatar and bio",
        "Public cards",
        "Unit costs",
        "Gains and losses",
        "Total value",
      ]
    : [
        "公开昵称",
        "头像与收藏简介",
        "公开卡片",
        "购买成本",
        "盈亏数据",
        "精确资产总额",
      ];
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || session?.user.id !== accountId) {
        request.current?.abort();
        modal.current?.close();
        setExpired(true);
        setBusy(false);
        setStatus("");
        setError("");
      }
    });
    return () => {
      data.subscription.unsubscribe();
      request.current?.abort();
    };
  }, [client, accountId]);

  async function download() {
    if (request.current || !accountId || expired || !client) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setStatus("");
    setError("");
    modal.current?.close();
    try {
      const response = await fetch("/api/account/export", {
        cache: "no-store",
        mode: "same-origin",
        redirect: "error",
        signal: controller.signal,
        headers: { "X-Nucleus-Account": accountId },
      });
      if (response.status === 401 || response.status === 403) {
        setExpired(true);
        return;
      }
      if (response.status === 413) {
        setError(
          en
            ? "Too many entries for a single download."
            : "记录超出单次下载上限。",
        );
        return;
      }
      if (
        !response.ok ||
        !response.headers.get("content-type")?.includes("application/json")
      )
        throw new Error("export");
      const text = await response.text();
      if (JSON.parse(text)?.format !== "nucleus-collector-v1")
        throw new Error("format");
      await verifyOwner(client, accountId);
      if (controller.signal.aborted) return;
      saveJson("nucleus-collector", text);
      setStatus(
        en
          ? "Download requested. Store your file securely."
          : "已请求下载，请妥善保管文件。",
      );
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof WorkspaceError && err.code === "signedOut")
        setExpired(true);
      else
        setError(
          en
            ? "Export failed. Your records have not changed. Please retry."
            : "导出失败，原记录未改动，请重试。",
        );
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <>
      <div className={common.layout}>
        <section className={common.panel}>
          <h2 className={style.icon}>
            <LockKeyhole size={18} aria-hidden />
            {en ? "Private records" : "账号记录"}
          </h2>
          <p className={style.text}>
            {en
              ? "Download your collections, portfolio, watchlist and alert rules as JSON. The file includes costs, quantities and targets. It excludes notes, research and login data."
              : "导出收藏夹、持仓、关注与提醒规则。JSON 文件含买入成本、数量和目标价，不含备注、研究记录或登录信息。"}
          </p>
          {!accountId || expired ? (
            <Link
              className={style.secondary}
              href="/login?returnTo=%2Fsettings"
              prefetch={false}
            >
              {en ? "Sign in to export" : "登录后导出"}{" "}
              <ArrowRight size={16} aria-hidden />
            </Link>
          ) : (
            <button
              className={style.primary}
              type="button"
              disabled={busy || !interactive || !client}
              onClick={() => {
                modal.current?.showModal();
                cancel.current?.focus();
              }}
            >
              <Download size={16} aria-hidden />
              {busy
                ? en
                  ? "Preparing…"
                  : "准备中…"
                : en
                  ? "Export private records"
                  : "导出账号记录"}
            </button>
          )}
          {expired || error ? (
            <p role="alert" className={style.message}>
              {expired
                ? en
                  ? "Your account has changed. Sign in again."
                  : "账号状态已变化，请重新登录。"
                : error}
            </p>
          ) : (
            <p className={style.message} role="status">
              {status}
            </p>
          )}
          <p className={style.sub}>
            {en
              ? "Remove entries individually in each workspace. Account deletion is currently unavailable."
              : "各工作区可逐条删除记录。当前暂不支持自助注销账号。"}
          </p>
        </section>
        <section className={common.panel}>
          <h2 className={style.icon}>
            <HardDrive size={18} aria-hidden />
            {en ? "This browser" : "这台设备"}
          </h2>
          <p className={style.text}>
            {en
              ? "Stars and saved filters are specific to this browser and domain. Use a backup when moving between the main site and the mirror."
              : "本机星标和筛选视图按浏览器与域名分别保存。在主站和备用站之间切换时，可以通过备份迁移。"}
          </p>
          <Link
            href="/market/backup"
            className={style.secondary}
            prefetch={false}
          >
            {en ? "Back up or restore" : "备份或恢复行情"}{" "}
            <ArrowRight size={16} aria-hidden />
          </Link>
          <p className={style.sub}>
            {en
              ? "Trial ledger entries clear on refresh and are never exported."
              : "试用记账刷新即清空，不会写入任何导出文件。"}
          </p>
        </section>
      </div>
      <details className={style.demo}>
        <summary>
          {en ? "Public profile preview · demo only" : "公开资料预览 · 仅演示"}
        </summary>
        <p className={style.text}>
          {en
            ? "Test how a public profile could look. These controls stay on this page and do not publish your data."
            : "仅在当前页面模拟公开资料展示范围，不会更改账号权限或公开你的真实资料。"}
        </p>
        <div>
          {labels.map((label, i) => (
            <label key={i}>
              <input
                type="checkbox"
                disabled={!interactive}
                checked={demo[i]}
                onChange={() => {
                  setSnapshot(undefined);
                  setDemo((prev) =>
                    prev.map((value, j) => (i === j ? !value : value)),
                  );
                }}
              />
              {label}
            </label>
          ))}
        </div>
        <button
          type="button"
          className={style.secondary}
          disabled={!interactive}
          onClick={() => setSnapshot(demo)}
        >
          {en ? "Preview fields" : "预览展示字段"}
        </button>
        {snapshot && (
          <p className={style.text} role="status">
            {labels.filter((_, i) => snapshot[i]).join(" · ") ||
              (en ? "All fields hidden" : "所有字段已隐藏")}
          </p>
        )}
      </details>
      <dialog
        ref={modal}
        className={common.dialog}
        aria-labelledby="export-title"
        aria-describedby="export-warning"
      >
        <h2 id="export-title">
          {en ? "Download financial details?" : "下载含成本的记录？"}
        </h2>
        <p id="export-warning">
          {en
            ? "Anyone with this unencrypted file can read your purchase history. Avoid downloading on a shared device."
            : "文件未加密，持有文件的人能看到买入记录。请避免在共享设备上下载。"}
        </p>
        <div>
          <button
            type="button"
            ref={cancel}
            onClick={() => modal.current?.close()}
          >
            {en ? "Cancel" : "取消"}
          </button>
          <button
            type="button"
            className={style.confirm}
            disabled={busy || expired}
            onClick={() => void download()}
          >
            {en ? "Download JSON" : "确认下载"}
          </button>
        </div>
      </dialog>
    </>
  );
}
