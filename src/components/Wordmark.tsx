/**
 * 字标：把图形标的三个笔画扩成 YOYI 四个字母。
 *
 * Y 的两条斜臂与 O 用墨色；两个 Y 的竖干和最后的 I 用朱色——
 * 这三个竖笔正好是「被记下来的那一条」，也是字标自带的栏格节奏。
 * 尺寸由调用方给（侧栏 20px、手机顶栏 14px），描边随 viewBox 缩放。
 */
export default function Wordmark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 70 24"
      role="img"
      aria-label="YOYI"
      fill="none"
      strokeLinecap="square"
      strokeWidth={2.2}
    >
      <title>YOYI</title>
      <g className="text-ink" stroke="currentColor">
        <path d="M2.6 3.5 10.6 11.5" />
        <path d="M18.6 3.5 10.6 11.5" />
        {/* O 的上下沿（含描边）与两个 Y 的竖干、I 同高：2.4–21.6 */}
        <circle cx="32.3" cy="12" r="8.5" />
        <path d="M46 3.5 54 11.5" />
        <path d="M62 3.5 54 11.5" />
      </g>
      <g className="text-seal" stroke="currentColor">
        <path d="M10.6 9.5v11" />
        <path d="M54 9.5v11" />
        <path d="M67.2 3.5v17" />
      </g>
    </svg>
  );
}
