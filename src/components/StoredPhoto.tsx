import { usePhotoUrl } from '../store/hooks'
import type { PhotoVariant } from '../photos/photoStore'

/** A photo stored on the device, loaded from IndexedDB by id. */
export function StoredPhoto({
  id,
  alt,
  variant = 'thumb',
  className,
}: {
  id: string
  alt: string
  variant?: PhotoVariant
  className?: string
}) {
  const url = usePhotoUrl(id, variant)
  if (!url) return <span className={`photo-placeholder ${className ?? ''}`} />
  return <img className={className} src={url} alt={alt} />
}
