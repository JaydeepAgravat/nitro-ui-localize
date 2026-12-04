import { siteName } from '@/lib/site'

/** The mark: a turning globe drawn in rounded bars, in the accent colour. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="80 80 352 352" aria-hidden="true" className={className}>
      <g fill="currentColor">
        <rect x="203.2" y="100.0" width="56.1" height="24" rx="12.0" />
        <rect x="275.3" y="100.0" width="67.2" height="24" rx="12.0" />
        <rect x="127.3" y="136.0" width="30.3" height="24" rx="12.0" />
        <rect x="173.6" y="136.0" width="91.2" height="24" rx="12.0" />
        <rect x="280.9" y="136.0" width="103.8" height="24" rx="12.0" />
        <rect x="104.2" y="172.0" width="37.2" height="24" rx="12.0" />
        <rect x="157.4" y="172.0" width="110.5" height="24" rx="12.0" />
        <rect x="283.9" y="172.0" width="123.9" height="24" rx="12.0" />
        <rect x="91.9" y="208.0" width="40.8" height="24" rx="12.0" />
        <rect x="148.7" y="208.0" width="120.7" height="24" rx="12.0" />
        <rect x="285.5" y="208.0" width="134.6" height="24" rx="12.0" />
        <rect x="88.0" y="244.0" width="42.0" height="24" rx="12.0" />
        <rect x="146.0" y="244.0" width="124.0" height="24" rx="12.0" />
        <rect x="286.0" y="244.0" width="138.0" height="24" rx="12.0" />
        <rect x="91.9" y="280.0" width="40.8" height="24" rx="12.0" />
        <rect x="148.7" y="280.0" width="120.7" height="24" rx="12.0" />
        <rect x="285.5" y="280.0" width="134.6" height="24" rx="12.0" />
        <rect x="104.2" y="316.0" width="37.2" height="24" rx="12.0" />
        <rect x="157.4" y="316.0" width="110.5" height="24" rx="12.0" />
        <rect x="283.9" y="316.0" width="123.9" height="24" rx="12.0" />
        <rect x="127.3" y="352.0" width="30.3" height="24" rx="12.0" />
        <rect x="173.6" y="352.0" width="91.2" height="24" rx="12.0" />
        <rect x="280.9" y="352.0" width="103.8" height="24" rx="12.0" />
        <rect x="203.2" y="388.0" width="56.1" height="24" rx="12.0" />
        <rect x="275.3" y="388.0" width="67.2" height="24" rx="12.0" />
      </g>
    </svg>
  )
}

/** The mark and the package name, for the nav bar and the landing page. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ''}`}>
      <Mark className="size-[1.15em] text-fd-primary" />
      <span className="font-medium tracking-tight">{siteName}</span>
    </span>
  )
}
