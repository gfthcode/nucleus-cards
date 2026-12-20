"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { FormEvent, useEffect, useState } from "react";
import {
  ArrowUpRight,
  CircleAlert,
  FileText,
  LoaderCircle,
  Send,
  ShieldCheck,
} from "lucide-react";
import type { ResearchResponse } from "@/lib/card-research-agent";
import styles from "./research-desk.module.css";

type ResearchTarget = { id: string; label: string };
type Session = {
  id: string;
  card_id: string;
  title: string;
  updated_at: string;
};
type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  evidence?: ResearchResponse["evidence"];
  tool_trace?: ResearchResponse["toolTrace"];
  created_at: string;
};
type ResearchDocument = {
  id: string;
  source_filename: string;
  byte_size: number;
  status: "uploaded" | "ready_for_review" | "approved" | "rejected" | "failed";
  extracted_fields?: {
    summary?: string;
    candidates?: Array<{
      playerName?: string;
      confidence?: "high" | "medium" | "low";
    }>;
    warnings?: string[];
  };
};

const questionSuggestions = [
  "这张卡的成交证据够不够？",
  "这名球员的场均和对位表现如何？",
  "和我的收藏重复吗？",
  "哪些信息会推翻当前判断？",
];

export function ResearchDesk({
  targets,
  initialCardId,
}: {
  targets: ResearchTarget[];
  initialCardId: string;
}) {
  const en = useI18n().locale === "en";
  const [signedOut, setSignedOut] = useState(false);
  const [connected, setConnected] = useState(false);
  const prompts = en
    ? [
        "Is the sale evidence sufficient?",
        "How are this player’s season averages and matchups?",
        "Is it a duplicate in my portfolio?",
        "What would change this conclusion?",
      ]
    : questionSuggestions;
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [selectedCardId, setSelectedCardId] = useState(initialCardId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState(prompts[0]);
  const [busy, setBusy] = useState(false);
  const [documents, setDocuments] = useState<ResearchDocument[]>([]);
  const [documentBusy, setDocumentBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState(
    en
      ? "Sessions are private to your account."
      : "登录后，研究记录只保存到你的私有空间。",
  );

  useEffect(() => {
    void fetch("/api/research/sessions")
      .then(async (response) => ({
        ok: response.ok,
        status: response.status,
        payload: await response.json(),
      }))
      .then(({ ok, status, payload }) => {
        if (!ok) {
          setSignedOut(status === 401 || status === 503);
          if (en) {
            setNotice(
              status === 401
                ? "Sign in to use private research."
                : "Private workspace unavailable.",
            );
            return;
          }
          setNotice(payload.error ?? "请先登录后使用研究工作台。");
          return;
        }
        setConnected(true);
        setSessions(payload.data ?? []);
      })
      .catch(() =>
        setNotice(
          en ? "Cannot load private sessions." : "暂时无法连接研究记录。",
        ),
      );
  }, [en]);

  useEffect(() => {
    if (!connected) return;
    void fetch("/api/research/documents")
      .then(async (response) => ({
        ok: response.ok,
        payload: await response.json(),
      }))
      .then(({ ok, payload }) => {
        if (ok) setDocuments(payload.data ?? []);
      })
      .catch(() => undefined);
  }, [connected]);

  async function uploadDocument(file: File | undefined) {
    if (!file || documentBusy) return;
    setDocumentBusy("upload");
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/research/documents", {
        method: "POST",
        body: form,
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "PDF 上传失败。");
      setDocuments((current) => [payload.data, ...current]);
      setNotice(
        "PDF 已进入你的私有审核区；请先提取草稿并核对，不会自动导入收藏。",
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "PDF 上传失败。");
    } finally {
      setDocumentBusy(null);
    }
  }

  async function extractDocument(id: string) {
    setDocumentBusy(id);
    try {
      const response = await fetch(`/api/research/documents/${id}/extract`, {
        method: "POST",
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "PDF 草稿提取失败。");
      setDocuments((current) =>
        current.map((document) =>
          document.id === id ? payload.data : document,
        ),
      );
      setNotice(
        "PDF 已生成待审核草稿。请核对候选卡片与字段；确认并不会自动写入收藏。 ",
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "PDF 草稿提取失败。");
    } finally {
      setDocumentBusy(null);
    }
  }

  async function approveDocument(id: string) {
    if (
      !window.confirm(
        "确认该草稿只保存为已审核记录？它不会自动新增收藏或持仓。",
      )
    )
      return;
    setDocumentBusy(id);
    try {
      const response = await fetch(`/api/research/documents/${id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "保存审核决定失败。");
      setDocuments((current) =>
        current.map((document) =>
          document.id === id ? payload.data : document,
        ),
      );
      setNotice(
        "审核决定已保存。下一步必须显式匹配到已核验卡片后，才可创建收藏记录。",
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "保存审核决定失败。");
    } finally {
      setDocumentBusy(null);
    }
  }

  async function loadMessages(session: Session) {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch(
        "/api/research/sessions/" +
          encodeURIComponent(session.id) +
          "/messages",
      );
      if (!response.ok) throw new Error();
      const payload = await response.json();
      setSessionId(session.id);
      setSelectedCardId(session.card_id);
      setMessages(payload.data ?? []);
      setQuestion("");
      setNotice(en ? "Opened saved research." : "已打开保存的研究。");
    } catch {
      setNotice(en ? "Cannot load this session." : "无法读取研究记录。");
    } finally {
      setBusy(false);
    }
  }

  async function ensureSession() {
    if (sessionId) return sessionId;
    const response = await fetch("/api/research/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId: selectedCardId }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error ?? "无法创建研究会话。");
    const created = payload.data as Session;
    setSessionId(created.id);
    setSessions((current) => [created, ...current]);
    return created.id;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (question.trim().length < 2 || busy || !connected) return;
    setBusy(true);
    try {
      const id = await ensureSession();
      const response = await fetch(`/api/research/sessions/${id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "研究请求失败。");
      const answer = payload.data as ResearchResponse;
      setMessages((current) => [
        ...current,
        {
          id: `local-user-${Date.now()}`,
          role: "user",
          content: question,
          created_at: new Date().toISOString(),
        },
        {
          id: `local-agent-${Date.now()}`,
          role: "assistant",
          content: answer.answer,
          evidence: answer.evidence,
          tool_trace: answer.toolTrace,
          created_at: answer.generatedAt,
        },
      ]);
      setQuestion("");
      setNotice(
        en
          ? "Research saved. No holdings or alerts were changed."
          : "研究记录已保存，未修改收藏、持仓或提醒。",
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "研究请求失败。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="research-desk"
      className={styles.desk}
      aria-label={en ? "Private research workspace" : "球星卡研究助理"}
    >
      <header>
        <div>
          <span>{en ? "RESEARCH DESK" : "收藏研究助理"}</span>
          <h2>{en ? "Private research workspace" : "私有研究工作台"}</h2>
          <p>
            {en
              ? "Research sales and season data. We check your holdings only when you ask about ownership or duplicates. Saved notes may be in Chinese."
              : "可核对成交和赛季表现。只有询问持仓或重复收藏时才会查询账户记录。"}
          </p>
        </div>
        <div className={styles.boundary}>
          <ShieldCheck size={17} />
          <span>
            {en ? "Read-only research" : "仅读取站内数据"}
            <br />
            {en ? "Confirm before saving" : "写入动作需确认"}
          </span>
        </div>
      </header>
      {signedOut && (
        <Link
          className={styles.signin}
          href={
            "/login?returnTo=" +
            encodeURIComponent("/analysis?card=" + initialCardId)
          }
        >
          {en ? "Sign in to save research" : "登录后保存研究"} ↗
        </Link>
      )}
      <div className={styles.grid}>
        <aside className={styles.history}>
          <b>{en ? "Private sessions" : "私有会话"}</b>
          <button
            type="button"
            disabled={busy}
            className={styles.newSession}
            onClick={() => {
              setSessionId(null);
              setSelectedCardId(initialCardId);
              setQuestion(prompts[0]);
              setMessages([]);
              setNotice(
                en
                  ? "Draft created. Send a question to save it."
                  : "已新建本地研究草稿，发送问题后才会保存。",
              );
            }}
          >
            {en ? "+ New session" : "+ 新建研究"}
          </button>
          {sessions.length ? (
            sessions.map((session) => (
              <button
                type="button"
                key={session.id}
                className={session.id === sessionId ? styles.activeSession : ""}
                disabled={busy}
                onClick={() => void loadMessages(session)}
              >
                {session.title}
                <small>
                  {new Date(session.updated_at).toLocaleDateString(
                    en ? "en-US" : "zh-CN",
                  )}
                </small>
              </button>
            ))
          ) : (
            <p>{en ? "No saved sessions." : "还没有已保存的研究会话。"}</p>
          )}
        </aside>
        <div className={styles.chat}>
          <div className={styles.target}>
            <label htmlFor="research-card">
              {en ? "Research target" : "研究对象"}
            </label>
            <select
              id="research-card"
              value={selectedCardId}
              disabled={Boolean(sessionId) || busy}
              onChange={(event) => setSelectedCardId(event.target.value)}
            >
              {!targets.some((t) => t.id === selectedCardId) && (
                <option value={selectedCardId}>
                  {en ? "Archived card" : "历史卡片"} · {selectedCardId}
                </option>
              )}
              {targets.map((target) => (
                <option key={target.id} value={target.id}>
                  {target.label}
                </option>
              ))}
            </select>
            {sessionId && (
              <small>
                {en
                  ? "Start a new session to change cards."
                  : "已有会话锁定研究对象，新建研究可切换卡片。"}
              </small>
            )}
          </div>
          <div className={styles.thread} aria-live="polite">
            {messages.length === 0 ? (
              <div className={styles.empty}>
                <CircleAlert size={18} />
                <div>
                  <p>
                    {en
                      ? "Choose a question or enter your own."
                      : "选择一个问题，或输入你想核对的细节。"}
                  </p>
                  <div
                    className={styles.questionSuggestions}
                    aria-label={en ? "Suggested questions" : "常用研究问题"}
                  >
                    {prompts.map((suggestion) => (
                      <button
                        type="button"
                        key={suggestion}
                        onClick={() => setQuestion(suggestion)}
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <article
                  key={message.id}
                  className={
                    message.role === "user"
                      ? styles.userMessage
                      : styles.agentMessage
                  }
                >
                  <b>
                    {message.role === "user"
                      ? en
                        ? "You"
                        : "你"
                      : en
                        ? "Research assistant"
                        : "研究助理"}
                  </b>
                  <p>{message.content}</p>
                  {message.evidence && (
                    <div className={styles.evidence}>
                      {message.evidence.map((item) => (
                        <div key={`${item.label}-${item.updatedAt}`}>
                          <strong>{item.label}</strong>
                          <span className={styles[item.status]}>
                            {item.status === "verified"
                              ? en
                                ? "Verified"
                                : "已核验"
                              : item.status === "demo"
                                ? en
                                  ? "Demo"
                                  : "演示"
                                : en
                                  ? "Limited"
                                  : "有限"}
                          </span>
                          <p>{item.detail}</p>
                          <small>
                            {item.source} ·{" "}
                            {item.sampleSize != null
                              ? `${item.sampleSize} ${item.label === "赛季场均" ? (en ? "games" : "场比赛") : en ? "samples" : "条样本"} · `
                              : ""}
                            {new Date(item.updatedAt).toLocaleString(
                              en ? "en-US" : "zh-CN",
                            )}
                          </small>
                        </div>
                      ))}
                    </div>
                  )}
                  {message.tool_trace && (
                    <small className={styles.tools}>
                      {en ? "Research steps · " : "研究路径 · "}
                      {message.tool_trace.map((tool) => tool.name).join(" · ")}
                    </small>
                  )}
                </article>
              ))
            )}
          </div>
          <form onSubmit={submit}>
            <label htmlFor="research-question">
              {en ? "Ask about this card" : "向研究助理提问"}
            </label>
            <div>
              <textarea
                id="research-question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                maxLength={600}
                placeholder={prompts[0]}
              />
              <button
                type="submit"
                disabled={busy || !connected || question.trim().length < 2}
              >
                {busy ? (
                  <LoaderCircle className={styles.spin} size={17} />
                ) : (
                  <Send size={17} />
                )}
                {en ? "Send" : "发送"}
              </button>
            </div>
          </form>
          <p role="status" className={styles.notice}>
            {notice}
          </p>
          <section
            className={styles.documents}
            aria-label={en ? "Review PDF" : "私有 PDF 审核导入"}
          >
            <div className={styles.documentHeading}>
              <div>
                <FileText size={16} />
                <b>{en ? "Review PDF" : "PDF 审核导入"}</b>
              </div>
              <label>
                <span>
                  {documentBusy === "upload"
                    ? en
                      ? "Uploading"
                      : "上传中"
                    : en
                      ? "Upload PDF"
                      : "上传 PDF"}
                </span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  disabled={!connected || Boolean(documentBusy)}
                  onChange={(event) =>
                    void uploadDocument(event.target.files?.[0])
                  }
                />
              </label>
            </div>
            <p>
              {en
                ? "Private to your account. Extracted fields require review before any import."
                : "仅存入当前登录用户的私有空间。提取结果始终是待审核草稿，文档中的文字不能调用工具或自动新增收藏。"}
            </p>
            {documents.length > 0 && (
              <div className={styles.documentList}>
                {documents.map((document) => (
                  <article key={document.id}>
                    <div>
                      <strong>{document.source_filename}</strong>
                      <small>
                        {Math.ceil(document.byte_size / 1024)} KB ·{" "}
                        {en
                          ? document.status.replaceAll("_", " ")
                          : (
                              {
                                uploaded: "待提取",
                                ready_for_review: "待审核",
                                approved: "已确认",
                                rejected: "已拒绝",
                                failed: "提取失败",
                              } as const
                            )[document.status]}
                      </small>
                    </div>
                    {document.status === "uploaded" && (
                      <button
                        type="button"
                        disabled={Boolean(documentBusy)}
                        onClick={() => void extractDocument(document.id)}
                      >
                        {en ? "Extract draft" : "提取草稿"}
                      </button>
                    )}
                    {document.status === "ready_for_review" && (
                      <button
                        type="button"
                        disabled={Boolean(documentBusy)}
                        onClick={() => void approveDocument(document.id)}
                      >
                        {en ? "Confirm review" : "确认审核"}
                      </button>
                    )}
                    {document.extracted_fields?.summary && (
                      <p>{document.extracted_fields.summary}</p>
                    )}
                    {document.extracted_fields?.warnings?.map((warning) => (
                      <small className={styles.warning} key={warning}>
                        {warning}
                      </small>
                    ))}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
      <footer>
        <ArrowUpRight size={14} />
        {en
          ? "For research only. Demo records do not verify sales."
          : "研究结果仅供参考，演示记录不作为真实成交依据。"}
      </footer>
    </section>
  );
}
