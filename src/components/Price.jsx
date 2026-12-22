/* A price, with the full price crossed out when the student has a discount. */
export default function Price({ price, full, reason, className = 'font-semibold text-gray-900' }) {
  const n = (v) => Number(v || 0).toLocaleString('en')
  if (!(price < full)) return <span className={`${className} whitespace-nowrap`}>{n(price)} EGP</span>
  return (
    <span className="inline-flex flex-col items-end">
      <span className="whitespace-nowrap"><s className="text-sm text-gray-500 mr-1.5" aria-label={`Full price ${n(full)} EGP`}>{n(full)}</s><span className={className}>{n(price)} EGP</span></span>
      {reason && <span className="text-xs font-semibold text-emerald-700">{reason}</span>}
    </span>
  )
}
