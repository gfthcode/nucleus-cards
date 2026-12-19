import type { Metadata } from "next";
import { productConfig } from "@/config/product";

export const examplePath = "/examples/asking-vs-sold";
export const exampleCardId = "2";
export const courtExample = "https://gfthcode.github.io/courtmatch-analytics/duel/";

export function publicUrl(path: string) {
  return new URL(path, productConfig.siteUrl).href;
}

const mirror = "https://nucleus-cards-gfthcode.netlify.app";

// Keep the working public mirror without ever forwarding a preview host, query, or fragment.
export function copyTarget(canonical: string, origin: string) {
  const url = new URL(canonical);
  return (origin === mirror ? mirror : url.origin) + url.pathname;
}

export function shareMetadata(
  path: string,
  title: string,
  description: string,
  english = false,
): Metadata {
  const url = publicUrl(path);
  const image = {
    url: publicUrl(path === examplePath || path === "/cards/" + exampleCardId ? "/nucleus-preview.png" : "/nucleus-catalog.png"),
    width: 1280,
    height: 640,
    alt: english ? "Nucleus Cards · NBA card research with demo data" : "Nucleus Cards · NBA 球星卡研究与演示数据",
  };
  return {
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: english ? "en_US" : "zh_CN",
      siteName: productConfig.name,
      url, title, description, images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
