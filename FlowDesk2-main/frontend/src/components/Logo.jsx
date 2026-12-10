export default function Logo({ compact = false }) {
  return (
    <span className="inline-flex items-center gap-2">
      <img
        src="/logo-emblem-bluehut.png"
        alt=""
        aria-hidden="true"
        className="h-[34px] w-[34px] shrink-0 object-contain"
      />
      <span className="text-xl font-extrabold tracking-tight text-navy">FlowDesk</span>
      {!compact && (
        <span className="hidden text-xs text-navy/60 md:inline">
          Automate · Organize · Grow
        </span>
      )}
    </span>
  );
}
