import { href } from "../router";

/** 404：全站统一一句话，模型 / 团队 / 评测集三种条目共用 */
export default function NotFound() {
  return (
    <div className="py-10">
      <h1 className="text-[26px]">没有这个条目</h1>
      <p className="text-ink-2 text-[14px]">
        可能是链接过期了。<a className="text-ink underline underline-offset-[3px] [text-decoration-color:var(--color-line)] hover:text-seal" href={href({ name: "track" })}>回总览</a>，或者去
        <a className="text-ink underline underline-offset-[3px] [text-decoration-color:var(--color-line)] hover:text-seal" href={href({ name: "models" })}>模型列表</a>搜一下。
      </p>
    </div>
  );
}
