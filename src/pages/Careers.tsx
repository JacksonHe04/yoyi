import { ArrowUpRight, ChevronDown } from "lucide-react";
import ListControls from "../components/ListControls";
import { titleOf } from "../crumbs";
import { CAREER_TEAMS } from "../data/careers";
import { useList, type ListConfig } from "../hooks/useList";
import { href } from "../router";
import { CAREER_CHANNEL_LABELS, type FundingRound, type LinkRef } from "../types";

type CareerTeam = (typeof CAREER_TEAMS)[number];

const order = ["创业", "上市 AI 公司", "大厂", "高校"];
const recruitingLabels = {
  open: "有公开投递入口",
  unverified: "国内入口待核实",
  merged: "已并入其他团队",
} as const;
const recruitingOrder = Object.keys(recruitingLabels);
const byName = (a: CareerTeam, b: CareerTeam) => a.team.name.localeCompare(b.team.name, "zh");
const config: ListConfig<CareerTeam> = {
  searchOf: ({ team, profile, channels }) => [
    team.name, team.nameEn, team.note, ...team.focus,
    profile.recruiting?.note,
    ...channels.map(({ label, note }) => `${label} ${note ?? ""}`),
  ].join(" "),
  searchPlaceholder: "搜索团队、产品或研究方向",
  sorts: [
    {
      id: "kind",
      label: "按团队类型",
      cmp: (a, b) =>
        order.indexOf(a.kind) - order.indexOf(b.kind)
        || recruitingOrder.indexOf(a.recruitingState) - recruitingOrder.indexOf(b.recruitingState)
        || byName(a, b),
    },
    { id: "name", label: "按名称", cmp: byName },
  ],
  filters: [
    {
      id: "kind",
      label: "团队类型",
      options: order.filter((kind) => CAREER_TEAMS.some((entry) => entry.kind === kind))
        .map((kind) => ({ value: kind, label: kind === "创业" ? "创业公司" : kind })),
      test: (entry, values) => values.includes(entry.kind),
    },
    {
      id: "channel",
      label: "投递渠道",
      options: Object.entries(CAREER_CHANNEL_LABELS).map(([value, label]) => ({ value, label })),
      test: (entry, values) => entry.channels.some(({ kind }) => values.includes(kind)),
    },
    {
      id: "recruiting",
      label: "招聘状态",
      options: Object.entries(recruitingLabels).map(([value, label]) => ({ value, label })),
      test: (entry, values) => values.includes(entry.recruitingState),
    },
  ],
};

const sourceStyle = "text-ink-3 underline underline-offset-[3px] hover:text-seal";
const metaStyle = "m-0 text-[12px] leading-[1.6] text-ink-3";
const desktopColumns = "xl:grid-cols-[minmax(165px,1fr)_minmax(190px,1.18fr)_minmax(155px,0.88fr)_minmax(155px,0.94fr)]";

function SourceLink({ link }: { link: LinkRef }) {
  return <a className={sourceStyle} href={link.url} target="_blank" rel="noopener noreferrer">{link.label}</a>;
}

function Round({ round }: { round: FundingRound }) {
  return (
    <>
      <p className="m-0 text-[14px] leading-[1.45] font-semibold tabular-nums">
        {round.name} <span className="whitespace-nowrap">{round.amount ?? "金额未披露"}</span>
      </p>
      <p className={metaStyle}>
        <time dateTime={round.date}>{round.date}</time> · {round.status} · <SourceLink link={round.source} />
      </p>
      {round.investors && <p className="m-0 mt-1 text-ink-2 text-[12.5px] leading-[1.55]">{round.investors}</p>}
      {round.note && <p className={`${metaStyle} mt-1`}>{round.note}</p>}
    </>
  );
}

function CareerRow({ entry }: { entry: CareerTeam }) {
  const { team, profile, kind, channels } = entry;
  const [latest, ...previous] = profile.funding ?? [];
  const { valuation, recruiting } = profile;
  const showFinance = kind === "创业" || latest || valuation;

  return (
    <li className="py-5 border-b border-line">
      <article className={`grid gap-x-5 gap-y-4 sm:grid-cols-2 ${desktopColumns}`}>
        <header className="min-w-0">
          <h2 className="text-[19px] leading-[1.35]">
            <a className="hover:text-seal" href={href({ name: "team", id: team.id })}>{team.name}</a>
          </h2>
          <p className={`${metaStyle} mt-1`}>
            {kind === "创业" ? "创业公司" : kind}
            {profile.listing && <> · <SourceLink link={profile.listing} /></>}
          </p>
          {team.focus.length > 0 && <p className="m-0 mt-2 text-ink-2 text-[13px] leading-[1.6]">{team.focus.join("、")}</p>}
        </header>
        {showFinance ? (
          <>
            <section aria-label="融资">
              <p className={`${metaStyle} mb-1 xl:sr-only`}>最近公开融资</p>
              {latest ? <Round round={latest} /> : <p className={metaStyle}>暂无可核实的融资记录</p>}
            </section>
            <section aria-label="估值">
              <p className={`${metaStyle} mb-1 xl:sr-only`}>公开估值</p>
              {valuation ? (
                <>
                  <p className="m-0 text-[14px] font-semibold leading-[1.45] tabular-nums">{valuation.amount}</p>
                  <p className={metaStyle}><time dateTime={valuation.date}>{valuation.date}</time> · {valuation.basis}</p>
                  <p className={metaStyle}><SourceLink link={valuation.source} /></p>
                  {valuation.note && <p className={`${metaStyle} mt-1`}>{valuation.note}</p>}
                </>
              ) : <p className={metaStyle}>暂无可核实的估值</p>}
            </section>
          </>
        ) : null}
        <section aria-label="投递渠道" className="min-w-0 xl:col-start-4">
          {recruiting && (
            <div className="mb-2">
              <p className="m-0 text-[13px] font-semibold leading-[1.5]">{recruitingLabels[recruiting.state]}</p>
              <p className={`${metaStyle} mt-1`}>{recruiting.note}</p>
              {recruiting.source && <p className={metaStyle}><SourceLink link={recruiting.source} /></p>}
            </div>
          )}
          {channels.length > 0 && (
            <ul className="m-0 p-0 list-none space-y-2">
              {channels.map((channel) => (
                <li key={channel.url}>
                  <a
                    href={channel.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${team.name} · ${channel.label}`}
                    className="inline-flex max-w-full gap-2 items-center border border-rule bg-surface px-2.5 py-1 text-[12.5px] leading-[1.6] font-semibold hover:border-seal hover:text-seal"
                  >
                    {channel.label}
                    <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
                  </a>
                  {channel.note && <p className={`${metaStyle} mt-1`}>{channel.note}</p>}
                </li>
              ))}
            </ul>
          )}
          <p className={`${metaStyle} mt-2 tabular-nums`}>核对于 <time dateTime={profile.checkedAt}>{profile.checkedAt}</time></p>
        </section>
        {previous.length > 0 && (
          <details className="group sm:col-span-2 xl:col-start-2 xl:col-span-3">
            <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 text-ink-2 text-[12px] hover:text-seal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-seal [&::-webkit-details-marker]:hidden">
              <ChevronDown className="size-3.5 group-open:rotate-180" aria-hidden />
              较早融资（{previous.length}）
            </summary>
            <ul className="mt-2 mb-0 pl-3 list-none border-l border-rule space-y-3">
              {previous.map((round) => <li key={`${round.date}-${round.name}`}><Round round={round} /></li>)}
            </ul>
          </details>
        )}
      </article>
    </li>
  );
}

export default function Careers() {
  const list = useList(CAREER_TEAMS, config);

  return (
    <div className="max-w-[1320px]">
      <header className="mb-6">
        <h1>{titleOf({ name: "careers" })}</h1>
        <p className="m-0 mt-2 max-w-[52em] text-ink-2 text-[13.5px] leading-[1.7]">
          查找中国 AI 求职团队，比较公开融资与估值。已核实的入口可直接投递，也可筛选国内入口待核实的团队。
        </p>
      </header>
      <ListControls state={list} />
      <div className={`hidden xl:grid ${desktopColumns} gap-5 border-y border-rule py-2 text-[12px] text-ink-3`} aria-hidden>
        <span>团队</span><span>最近公开融资</span><span>公开估值</span><span>投递渠道</span>
      </div>
      <ul className="m-0 p-0 list-none border-t border-rule xl:border-t-0">
        {list.view.map((entry) => <CareerRow key={entry.team.id} entry={entry} />)}
        {list.view.length === 0 && (
          <li className="py-7 text-ink-3 text-[13.5px]">
            没有符合条件的团队。{" "}
            {list.isFiltered && <button type="button" className="border-0 bg-transparent p-0 cursor-pointer text-seal underline" onClick={list.clear}>清除搜索和筛选</button>}
          </li>
        )}
      </ul>
    </div>
  );
}
