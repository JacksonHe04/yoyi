import { useEffect, useState } from "react";
import { CATEGORIES, type CategoryId } from "./types";

export type Route =
  /** 行业追踪。站点的主区，路径在 #/track 下 */
  | { name: "track" }
  /** 模型列表。六个方向是页签，不再各占一条路由；`tab` 缺省时取第一个方向 */
  | { name: "models"; tab?: CategoryId }
  | { name: "model"; id: string }
  | { name: "teams" }
  | { name: "team"; id: string }
  | { name: "careers" }
  | { name: "evals" }
  | { name: "eval"; id: string }
  | { name: "readings" }
  /** 关于本站：口径与更新日志（入口在侧栏底行） */
  | { name: "about"; tab?: AboutTab };

const CAT_IDS = CATEGORIES.map((c) => c.id) as string[];

/** 追踪区的路径前缀 */
export const TRACK_PREFIX = "track";
/** 「关于」的前缀 */
export const ABOUT_PREFIX = "about";
/** 关于页的页签：目前只有更新日志 */
export type AboutTab = "log";

/**
 * 解析 hash。本站只承载行业追踪：曾经的工作台路由（`#/studio*`）与「我」
 * （`#/me`）不在这里解析，落到追踪首页——发出去过的链接不能报错，
 * 但工作台是另一个站，不在公开仓里。
 */
export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const [head0] = parts;

  if (head0 === ABOUT_PREFIX) return { name: "about", tab: "log" };

  // 追踪区统一在 #/track 下；不带前缀的老地址一律照样解析（发出去过的链接不能断）
  const rest = head0 === TRACK_PREFIX ? parts.slice(1) : parts;
  const [head, second] = rest;

  if (!head) return { name: "track" };
  if (head === "models") {
    return { name: "models", tab: CAT_IDS.includes(second) ? (second as CategoryId) : undefined };
  }
  if (head === "model" && second) return { name: "model", id: second };
  if (head === "teams") return { name: "teams" };
  if (head === "team" && second) return { name: "team", id: second };
  if (head === "careers") return { name: "careers" };
  if (head === "readings") return { name: "readings" };
  if (head === "evals") return { name: "evals" };
  if (head === "eval" && second) return { name: "eval", id: second };
  // 发出去过的方向深链（#/track/video-gen）不能断：收进模型页的对应页签
  if (CAT_IDS.includes(head)) return { name: "models", tab: head as CategoryId };
  return { name: "track" };
}

export function href(route: Route): string {
  const t = `#/${TRACK_PREFIX}`;
  switch (route.name) {
    case "track":
      return t;
    case "models":
      return `${t}/models${route.tab ? `/${route.tab}` : ""}`;
    case "model":
      return `${t}/model/${route.id}`;
    case "teams":
      return `${t}/teams`;
    case "team":
      return `${t}/team/${route.id}`;
    case "careers":
      return `${t}/careers`;
    case "readings":
      return `${t}/readings`;
    case "evals":
      return `${t}/evals`;
    case "eval":
      return `${t}/eval/${route.id}`;
    case "about":
      return `#/${ABOUT_PREFIX}`;
  }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash));
  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash(location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return route;
}
