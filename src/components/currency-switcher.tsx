"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import type { Currency } from "@/config/product";
import { useI18n } from "@/i18n/client";

const storageKey = "nucleus-currency";
const fallbackRates = { CNY: 1, HKD: 1.09, USD: 0.14 };
type Rates = {
  rates: typeof fallbackRates;
  source: "live" | "fallback";
  asOf?: string | null;
};
const fallback: Rates = { rates: fallbackRates, source: "fallback" };
const CurrencyContext = createContext<{
  currency: Currency;
  choose: (currency: Currency) => void;
  rates: Rates;
} | null>(null);

// One read for the shell. Amounts never start requests or register individual listeners.
const subscribe = (callback: () => void) => {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
};
function readCurrency() {
  try {
    return localStorage.getItem(storageKey) === "HKD" ? "HKD" : "CNY";
  } catch {
    return "CNY";
  }
}
export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const { locale } = useI18n();
  const stored = useSyncExternalStore(
    subscribe,
    readCurrency,
    () => "CNY" as const,
  );
  const [override, setOverride] = useState<Currency>();
  const currency = locale === "en" ? "USD" : (override ?? stored);
  const [rates, setRates] = useState<Rates>(fallback);
  const choose = useCallback(
    (next: Currency) => {
      if (locale === "en" || next === "USD") return;
      try {
        localStorage.setItem(storageKey, next);
      } catch {
        /* tab-only selection */
      }
      setOverride(next);
    },
    [locale],
  );
  const convert = currency !== "CNY";
  useEffect(() => {
    if (!convert) return;
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch("/api/exchange-rates", {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Rates unavailable");
        const data: Rates = await response.json();
        if (
          data.source !== "live" ||
          ![data.rates?.HKD, data.rates?.USD].every(
            (rate) => Number.isFinite(rate) && rate > 0,
          )
        ) {
          throw new Error("Incomplete rates");
        }
        if (!controller.signal.aborted) setRates(data);
      } catch {
        if (!controller.signal.aborted) setRates(fallback);
      }
    }
    const timer = window.setTimeout(refresh, 0);
    const interval = window.setInterval(refresh, 3600000);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [convert]);
  return (
    <CurrencyContext.Provider value={{ currency, choose, rates }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const state = useContext(CurrencyContext);
  if (!state) throw new Error("CurrencyProvider required");
  return state;
}

type AmountProps = { cny?: number; className?: string };
export function DisplayedAmount({ cny, className }: AmountProps) {
  const { currency, rates } = useCurrency();
  if (cny == null || !Number.isFinite(cny))
    return <span className={className}>–</span>;
  const label =
    currency === "CNY" ? "人民币 ¥" : currency === "HKD" ? "港币 HK$" : "USD $";
  const estimated = currency !== "CNY" && rates.source !== "live";
  const hint = estimated
    ? currency === "USD"
      ? "Estimated conversion"
      : "参考汇率换算"
    : undefined;
  return (
    <span className={className} title={hint}>
      {estimated ? "≈ " : ""}
      {label}
      {Math.round(cny * rates.rates[currency]).toLocaleString(
        currency === "USD" ? "en-US" : "zh-CN",
      )}
    </span>
  );
}

export function CurrencyValue({
  cny,
  upperCny,
  className,
}: AmountProps & { upperCny?: number }) {
  const { locale } = useI18n();
  const { currency, choose, rates } = useCurrency();
  const en = locale === "en";
  const choices: Currency[] = en ? ["USD"] : ["CNY", "HKD"];
  return (
    <div className={`currency-value ${className ?? ""}`}>
      <div role="group" aria-label={en ? "Currency" : "显示币种"}>
        {choices.map((item) => (
          <button
            type="button"
            key={item}
            className={currency === item ? "active" : ""}
            aria-pressed={currency === item}
            disabled={choices.length === 1}
            onClick={() => choose(item)}
          >
            {item}
          </button>
        ))}
      </div>
      {cny == null ? (
        <b className="no-data">
          {en ? "No verified sale" : "暂无可信成交数据"}
        </b>
      ) : (
        <>
          <b>
            <DisplayedAmount cny={cny} />
            {upperCny != null && upperCny !== cny && (
              <>
                {" "}
                – <DisplayedAmount cny={upperCny} />
              </>
            )}
          </b>
          {currency !== "CNY" && (
            <small>
              {rates.source === "live" ? (
                <>
                  <a
                    href="https://www.exchangerate-api.com/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    ExchangeRate-API
                  </a>{" "}
                  · {rates.asOf?.slice(0, 10)}{" "}
                  {en ? "Converted from CNY" : "由人民币换算"}
                </>
              ) : en ? (
                "Estimated conversion · rate unavailable"
              ) : (
                "暂用参考汇率估算"
              )}
            </small>
          )}
        </>
      )}
    </div>
  );
}
