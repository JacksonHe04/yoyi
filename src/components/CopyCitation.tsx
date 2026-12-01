import { useEffect, useRef, useState } from "react";
import { getTeam } from "../data";
import {
  BRAND_NAME,
  EVIDENCE_META,
  WEIGHTS_META,
  WINDOW,
  type Availability,
  type Model,
} from "../types";
import { Check, Copy } from "lucide-react";

/**
 * 可得性一段：权重状态 + 拿不拿得到。
 * 只读 availability 字段，缺失就写「权重待确认」，不猜（§8.3）。
 * 徽章用「闭源」，行文里补成「权重闭源」，读起来才不悬空（§5.4）。
 */
function availabilityPhrase(a?: Availability): string {
  const weights = a?.weights ?? "unknown";
  const label = WEIGHTS_META[weights].label;
  const parts = [label.startsWith("权重") ? label : `权重${label}`];

  if (weights === "open" || weights === "partial") {
    if (typeof a?.downloads === "number") parts.push(`HF 下载 ${a.downloads.toLocaleString("en-US")}`);
    else if (a?.api) parts.push(a.api);
  } else if (weights === "closed") {
    parts.push(a?.api ?? "未开放获取");
  }

  return parts.join("，");
}

/**
 * §5.4 的引用格式，四段固定顺序：
 * > YOYI 26-10-28 读数 · 模型名（团队）：证据③（无量化，只有 demo 或通稿），权重闭源，未开放获取。
 * 日期取站点读数日（WINDOW.updated），其余全部从条目取。
 */
export function buildCitation(m: Model, teamName?: string): string {
  const team = teamName ?? getTeam(m.teamId)?.name ?? m.org;
  const marks = m.evidence.join("");
  const evidence = m.evidence.map((e) => EVIDENCE_META[e]).join("；");
  const head = `> ${BRAND_NAME} ${WINDOW.updated} 读数 · ${m.name}（${team}）：`;
  return `${head}证据${marks}（${evidence}），${availabilityPhrase(m.availability)}。`;
}

/** 剪贴板写入，失败时用 execCommand 兜底；两者都不行返回 false 交给页面提示手动复制 */
async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      // 窗口失焦时 writeText 可能既不 resolve 也不 reject，加超时保证一定有反馈
      await Promise.race([
        navigator.clipboard.writeText(text),
        new Promise<never>((_, reject) => {
          window.setTimeout(() => reject(new Error("clipboard timeout")), 1200);
        }),
      ]);
      return true;
    }
  } catch {
    // 非安全上下文、无焦点或被拒绝时落到下面的兜底
  }

  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.top = "0";
    el.style.left = "-9999px";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export default function CopyCitation({ model }: { model: Model }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const timer = useRef<number | null>(null);
  const text = buildCitation(model);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const onClick = async () => {
    const ok = await writeClipboard(text);
    setState(ok ? "done" : "failed");
    if (timer.current !== null) window.clearTimeout(timer.current);
    if (ok) timer.current = window.setTimeout(() => setState("idle"), 2000);
  };

  return (
    <span className="inline-flex items-baseline flex-wrap gap-x-[10px] gap-y-[6px]">
      <button
        type="button"
        className={`inline-flex items-center gap-[5px] px-[11px] py-1 border rounded-badge bg-transparent font-[inherit] leading-[1.75] text-[12.5px] cursor-pointer transition-[background-color,color,border-color] duration-200 ease-paper hover:bg-seal hover:text-paper ${state === "done" ? "bg-seal border-seal text-paper" : "border-seal text-seal"}`}
        onClick={onClick}
        title={text}
      >
        {state === "done" ? (
          <>
            <Check className="size-[15px] shrink-0 stroke-[1.75]" aria-hidden />
            已复制
          </>
        ) : (
          <>
            <Copy className="size-[15px] shrink-0 stroke-[1.75]" aria-hidden />
            复制引用
          </>
        )}
      </button>
      {state === "failed" && (
        <span className="flex-[1_1_100%] text-ink-3 text-[12.5px] leading-[1.7]" role="status">
          复制失败。可以手动选中这一行：
          <code className="block mt-[6px] px-3 py-[10px] border-l-2 border-line bg-surface text-ink-2 font-mono text-[12px] leading-[1.6] whitespace-pre-wrap break-words">{text}</code>
        </span>
      )}
    </span>
  );
}
