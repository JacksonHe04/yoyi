import { RECOMMENDATIONS } from "../data";
import { ReadingsHeader } from "./pageHeaders";
import ListControls from "../components/ListControls";
import { useList } from "../hooks/useList";

const minutesOf = (r: (typeof RECOMMENDATIONS)[number]) =>
  r.minutes ? (r.minutes >= 60 ? `${Math.round(r.minutes / 60)} 小时` : `${r.minutes} 分钟`) : "";

const KINDS = ["播客", "视频", "文章"] as const;
const LANGS = ["中文", "英文"] as const;

export default function Readings() {
  const list = useList(RECOMMENDATIONS, {
    searchOf: (r) => `${r.title} ${r.people.join(" ")} ${r.show} ${r.why}`,
    searchPlaceholder: "搜索标题、作者、来源",
    sorts: [{ id: "default", label: "默认", cmp: () => 0 }],
    filters: [
      {
        id: "kind",
        label: "类型",
        options: KINDS.filter((k) => RECOMMENDATIONS.some((r) => r.kind === k)).map((k) => ({
          value: k,
          label: `${k} ${RECOMMENDATIONS.filter((r) => r.kind === k).length}`,
        })),
        test: (r, vals) => vals.includes(r.kind),
      },
      {
        id: "lang",
        label: "语言",
        options: LANGS.map((l) => ({
          value: l,
          label: `${l} ${RECOMMENDATIONS.filter((r) => r.lang === l).length}`,
        })),
        test: (r, vals) => vals.includes(r.lang),
      },
    ],
  });

  return (
    <>
      <div className="xl:hidden mb-6">
        <ReadingsHeader />
      </div>

      <ListControls state={list} />

      <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3 m-0 p-0 list-none">
        {list.view.map((r) => (
          <li key={r.id}>
            <a
              className="flex flex-col gap-[9px] h-full p-4 border border-line transition-[background-color,box-shadow,border-color] duration-200 ease-paper hover:bg-wash hover:shadow-[inset_2px_0_0_var(--color-seal)] hover:border-rule"
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-ink font-serif text-[16px] font-semibold leading-[1.4]">{r.title}</span>
                <span className="flex-none text-ink-3 text-[11.5px] tabular-nums">
                  {r.kind} · {r.lang}
                  {minutesOf(r) ? ` · ${minutesOf(r)}` : ""}
                </span>
              </span>
              <span className="text-ink-3 text-[12px]">{r.show}　{r.people.join("、")}</span>
              <span className="mt-auto pt-2 border-t border-line text-ink-2 text-[12.5px] leading-[1.65]">{r.why}</span>
            </a>
          </li>
        ))}
        {list.view.length === 0 && <li className="col-span-full py-7 text-ink-3 text-[13.5px] list-none">没有符合条件的条目。</li>}
      </ul>

      <section className="mt-10">
        <p className="m-0 max-w-[var(--container-measure)] text-ink-2 text-[13.5px] leading-[1.75]">
          这份清单会持续补。如果你听完觉得某期特别值得推荐，告诉我加进去——我只收能核实到原始出处的，
          不写「据说某某讲过」。
        </p>
      </section>
    </>
  );
}
