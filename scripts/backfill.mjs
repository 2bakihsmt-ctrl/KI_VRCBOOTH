// shops.json のショップ名とサムネイルを、BOOTHページから補完する
// GitHub Actions から実行する想定。外部ライブラリ不使用。
import { readFile, writeFile } from "node:fs/promises";

const FILE = new URL("../shops.json", import.meta.url);

function decodeEntities(text) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)));
}

export function parseShopPage(html) {
  let shopName = "";
  let thumbnailUrl = "";

  // ショップ名: .home-link-container__nickname 内のリンクテキスト
  const nickname = html.match(
    /home-link-container__nickname[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/
  );
  if (nickname) {
    shopName = decodeEntities(nickname[1].replace(/<[^>]+>/g, "")).trim();
  }
  if (!shopName) {
    const ogTitle =
      html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/) ||
      html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:title["']/);
    if (ogTitle) shopName = decodeEntities(ogTitle[1]).trim();
  }

  const ogImage =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']*)["']/) ||
    html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:image["']/);
  if (ogImage) thumbnailUrl = decodeEntities(ogImage[1]).trim();

  return { shopName, thumbnailUrl };
}

async function fetchShop(shopUrl) {
  const res = await fetch(shopUrl, {
    redirect: "follow",
    signal: AbortSignal.timeout(15000),
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "ja,en-US;q=0.9,en;q=0.8",
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseShopPage(await res.text());
}

async function main() {
  const doc = JSON.parse(await readFile(FILE, "utf8"));
  let changed = false;

  for (const shop of doc.shops ?? []) {
    const subdomain = new URL(shop.shopUrl).hostname.split(".")[0];
    const needsName = !shop.shopName || shop.shopName === subdomain;
    const needsThumb = !shop.thumbnailUrl;
    if (!needsName && !needsThumb) continue;

    try {
      const info = await fetchShop(shop.shopUrl);
      console.log(shop.shopUrl, "->", JSON.stringify(info));
      if (needsName && info.shopName && info.shopName !== subdomain) {
        shop.shopName = info.shopName;
        changed = true;
      }
      if (needsThumb && info.thumbnailUrl) {
        shop.thumbnailUrl = info.thumbnailUrl;
        changed = true;
      }
    } catch (e) {
      console.error(shop.shopUrl, "failed:", String(e && e.message || e));
    }
  }

  if (changed) {
    await writeFile(FILE, JSON.stringify(doc, null, 2) + "\n");
    console.log("shops.json updated");
  } else {
    console.log("no changes");
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
