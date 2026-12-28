import { clsx } from 'clsx'
import { Star } from 'lucide-react'

// ─── StarRating ───────────────────────────────────────────────────────────────
interface StarRatingProps {
  rating: number
  maxStars?: number
  size?: 'sm' | 'md' | 'lg'
  showValue?: boolean
  reviewCount?: number
  interactive?: boolean
  onRate?: (rating: number) => void
  className?: string
}

const starSizes = {
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-5 h-5',
}

export function StarRating({
  rating,
  maxStars = 5,
  size = 'md',
  showValue = true,
  reviewCount,
  interactive = false,
  onRate,
  className,
}: StarRatingProps) {
  const stars = Array.from({ length: maxStars }, (_, i) => {
    const filled = i < Math.floor(rating)
    const partial = !filled && i < rating
    return { filled, partial, index: i + 1 }
  })

  return (
    <div
      className={clsx('flex items-center gap-1', className)}
      role={interactive ? 'radiogroup' : undefined}
      aria-label={`Rating: ${rating.toFixed(1)} out of ${maxStars} stars`}
    >
      {stars.map(({ filled, partial, index }) => (
        <button
          key={index}
          type="button"
          role={interactive ? 'radio' : undefined}
          aria-checked={interactive ? index === Math.round(rating) : undefined}
          aria-label={interactive ? `${index} star${index !== 1 ? 's' : ''}` : undefined}
          onClick={interactive && onRate ? () => onRate(index) : undefined}
          className={clsx(
            interactive
              ? 'cursor-pointer hover:scale-110 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded'
              : 'cursor-default pointer-events-none'
          )}
        >
          <Star
            className={clsx(
              starSizes[size],
              'transition-colors',
              filled
                ? 'fill-amber-400 text-amber-400'
                : partial
                ? 'fill-amber-400/50 text-amber-400'
                : 'fill-transparent text-white/20'
            )}
          />
        </button>
      ))}
      {showValue && (
        <span className="text-sm font-semibold text-white ml-0.5">
          {rating.toFixed(1)}
        </span>
      )}
      {reviewCount !== undefined && (
        <span className="text-sm text-text-muted">
          ({reviewCount.toLocaleString()})
        </span>
      )}
    </div>
  )
}

// ─── Badge ────────────────────────────────────────────────────────────────────
type BadgeVariant = 'gold' | 'teal' | 'green' | 'orange' | 'gray' | 'red'

interface BadgeProps {
  children: React.ReactNode
  variant?: BadgeVariant
  icon?: React.ReactNode
  className?: string
}

const badgeVariants: Record<BadgeVariant, string> = {
  gold:   'bg-amber-400/15 text-amber-300 border border-amber-400/30',
  teal:   'bg-violet-500/15 text-violet-200 border border-violet-400/30',
  green:  'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30',
  orange: 'bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-400/30',
  gray:   'bg-white/[0.06] text-slate-300 border border-white/10',
  red:    'bg-red-500/15 text-red-300 border border-red-400/30',
}

export function Badge({ children, variant = 'gray', icon, className }: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold',
        badgeVariants[variant],
        className
      )}
    >
      {icon && <span aria-hidden="true" className="flex-shrink-0">{icon}</span>}
      {children}
    </span>
  )
}

// ─── Card ─────────────────────────────────────────────────────────────────────
interface CardProps {
  id?: string
  children: React.ReactNode
  className?: string
  elevated?: boolean
  hover?: boolean
  onClick?: () => void
  as?: 'div' | 'article' | 'section' | 'li'
}

export function Card({
  id,
  children,
  className,
  elevated = false,
  hover = false,
  onClick,
  as: Tag = 'div',
}: CardProps) {
  return (
    <Tag
      id={id}
      onClick={onClick}
      className={clsx(
        'bg-gradient-card rounded-card border border-white/[0.13] overflow-hidden backdrop-blur-md',
        elevated ? 'shadow-elevated border-white/[0.12]' : 'shadow-card',
        hover &&
          'transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-400/45 hover:shadow-[0_12px_36px_rgba(139,92,246,0.18)] cursor-pointer',
        onClick && 'cursor-pointer',
        className
      )}
    >
      {children}
    </Tag>
  )
}

// ─── Skeleton Loader ───────────────────────────────────────────────────────────
interface SkeletonProps {
  className?: string
  lines?: number
}

export function Skeleton({ className, lines = 1 }: SkeletonProps) {
  if (lines === 1) {
    return (
      <div
        className={clsx(
          'bg-gradient-to-r from-white/[0.05] via-white/[0.11] to-white/[0.05] rounded-xl animate-pulse',
          className
        )}
      />
    )
  }
  return (
    <div className="space-y-2">
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className={clsx(
            'bg-gradient-to-r from-white/[0.05] via-white/[0.11] to-white/[0.05] rounded-lg h-4 animate-pulse',
            i === lines - 1 && 'w-2/3',
            className
          )}
        />
      ))}
    </div>
  )
}

// ─── Status Dot ───────────────────────────────────────────────────────────────
type StatusType = 'available' | 'emergency_available' | 'busy' | 'offline'

const statusConfig: Record<StatusType, { color: string; label: string }> = {
  available:           { color: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]', label: 'Available' },
  emergency_available: { color: 'bg-fuchsia-400 animate-pulse shadow-[0_0_8px_rgba(232,121,249,0.8)]', label: 'Emergency Available' },
  busy:                { color: 'bg-amber-400', label: 'Busy' },
  offline:             { color: 'bg-slate-500', label: 'Offline' },
}

export function StatusDot({ status }: { status?: string | null }) {
  const safeStatus: StatusType =
    status && status in statusConfig
      ? (status as StatusType)
      : status === 'online'
        ? 'available'
        : 'offline'
  const { color, label } = statusConfig[safeStatus]
  return (
    <span
      className={clsx('inline-block w-2.5 h-2.5 rounded-full flex-shrink-0', color)}
      role="img"
      aria-label={label}
      title={label}
    />
  )
}

// ─── VSC Verified Badge ────────────────────────────────────────────────────────
export function VscBadge({ className }: { className?: string }) {
  return (
    <Badge
      variant="gold"
      icon={
        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
        </svg>
      }
      className={clsx('font-bold tracking-wide', className)}
    >
      VSC Verified
    </Badge>
  )
}

// ─── Community Vouched Badge ───────────────────────────────────────────────────
export function VouchedBadge({ className }: { className?: string }) {
  return (
    <Badge
      variant="green"
      icon={
        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
        </svg>
      }
      className={className}
    >
      Community Vouched
    </Badge>
  )
}
