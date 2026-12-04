import type { CSSProperties } from 'react'
import type { PhotoVariant } from '../photos/photoStore'
import { usePhotoUrl } from '../store/hooks'
import type { Piece, PieceType } from '../types'

interface PieceArtProps {
  piece?: Pick<
    Piece,
    | 'id'
    | 'type'
    | 'color'
    | 'accent'
    | 'coverPhotoId'
    | 'customName'
    | 'autoName'
  >
  /** Shows a picked photo before it is saved. */
  previewUrl?: string
  variant?: PhotoVariant
  type?: PieceType
  color?: string
  accent?: string
  className?: string
  style?: CSSProperties
  decorative?: boolean
}

const fallbackColor = '#d8c8ab'
const fallbackAccent = '#8b745b'

export function PieceArt({
  piece,
  previewUrl,
  variant = 'thumb',
  type = 'mug',
  color = fallbackColor,
  accent = fallbackAccent,
  className,
  style,
  decorative = false,
}: PieceArtProps) {
  const storedUrl = usePhotoUrl(piece?.coverPhotoId, variant)
  const imageUrl = previewUrl ?? storedUrl
  const resolvedType = piece?.type ?? type
  const resolvedColor = piece?.color ?? color
  const resolvedAccent = piece?.accent ?? accent
  const gradientId = `piece-gradient-${(piece?.id ?? resolvedType).replace(
    /[^a-z0-9]/gi,
    '',
  )}`
  const commonProps = {
    fill: `url(#${gradientId})`,
    stroke: 'rgba(51, 41, 33, .28)',
    strokeWidth: 1.4,
  }

  if (imageUrl) {
    return (
      <img
        className={`${className ?? ''} piece-photo`}
        style={style}
        src={imageUrl}
        alt={decorative ? '' : (piece?.customName ?? piece?.autoName ?? 'Piece photo')}
      />
    )
  }

  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 120 120"
      role={decorative ? 'presentation' : 'img'}
      aria-label={decorative ? undefined : `${resolvedType} silhouette`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={resolvedColor} />
          <stop offset=".72" stopColor={resolvedColor} />
          <stop offset="1" stopColor={resolvedAccent} />
        </linearGradient>
        <filter id={`${gradientId}-shadow`} x="-30%" y="-30%" width="160%" height="180%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodOpacity=".23" />
        </filter>
      </defs>
      <g filter={`url(#${gradientId}-shadow)`}>
        {resolvedType === 'mug' && (
          <>
            <path d="M24 35h58l-5 57c-1 10-9 16-19 16H47c-10 0-18-6-19-16z" {...commonProps} />
            <path
              d="M81 44c22-5 27 8 25 22-2 17-15 23-28 20"
              fill="none"
              stroke={resolvedAccent}
              strokeWidth="9"
              strokeLinecap="round"
            />
            <ellipse cx="53" cy="35" rx="29" ry="7" fill={resolvedAccent} opacity=".44" />
          </>
        )}
        {resolvedType === 'cup' && (
          <>
            <path d="M29 28h61l-7 69c-1 8-8 13-16 13H52c-8 0-15-5-16-13z" {...commonProps} />
            <ellipse cx="59.5" cy="29" rx="30.5" ry="7" fill={resolvedAccent} opacity=".42" />
          </>
        )}
        {resolvedType === 'bowl' && (
          <>
            <path d="M15 51h90c-5 35-22 54-45 54S20 86 15 51z" {...commonProps} />
            <ellipse cx="60" cy="51" rx="45" ry="10" fill={resolvedAccent} opacity=".42" />
            <path d="M43 103h34" stroke={resolvedAccent} strokeWidth="4" strokeLinecap="round" />
          </>
        )}
        {resolvedType === 'plate' && (
          <>
            <ellipse cx="60" cy="65" rx="52" ry="29" {...commonProps} />
            <ellipse
              cx="60"
              cy="63"
              rx="35"
              ry="17"
              fill="none"
              stroke={resolvedAccent}
              strokeWidth="3"
              opacity=".55"
            />
          </>
        )}
        {resolvedType === 'vase' && (
          <>
            <path
              d="M46 12h28l-3 22c0 8 7 15 13 24 8 12 14 27 8 40-5 11-17 17-32 17s-27-6-32-17c-6-13 0-28 8-40 6-9 13-16 13-24z"
              {...commonProps}
            />
            <ellipse cx="60" cy="13" rx="14" ry="4" fill={resolvedAccent} opacity=".5" />
          </>
        )}
        {resolvedType === 'jar' && (
          <>
            <path d="M34 35h52l8 17-5 48c-1 9-9 15-18 15H49c-9 0-17-6-18-15l-5-48z" {...commonProps} />
            <path d="M38 24h44l5 12H33z" fill={resolvedAccent} stroke="rgba(51,41,33,.28)" strokeWidth="1.4" />
            <path d="M49 18h22v7H49z" fill={resolvedColor} stroke="rgba(51,41,33,.28)" strokeWidth="1.4" />
          </>
        )}
        {resolvedType === 'planter' && (
          <>
            <path d="M20 38h80l-10 65c-1 7-7 12-15 12H45c-8 0-14-5-15-12z" {...commonProps} />
            <path d="M17 30h86v16H17z" fill={resolvedAccent} stroke="rgba(51,41,33,.28)" strokeWidth="1.4" rx="4" />
            <circle cx="60" cy="105" r="4" fill="rgba(55,43,34,.45)" />
          </>
        )}
        {resolvedType === 'sculpture' && (
          <>
            <path
              d="M55 8c12 8 4 24 17 31 11 6 25-1 31 12 7 15-12 23-10 37 1 11-5 25-18 27-14 2-15-14-28-15-12-1-27 7-33-5-8-16 13-25 10-39-2-12 4-26 16-29 10-2 15 5 25 7z"
              {...commonProps}
            />
          </>
        )}
        {resolvedType === 'tile' && (
          <>
            <path d="M22 17h76v86H22z" rx="8" {...commonProps} />
            <path d="M35 31h50M35 44h50M35 57h50" stroke={resolvedAccent} strokeWidth="3" opacity=".45" />
          </>
        )}
      </g>
    </svg>
  )
}
