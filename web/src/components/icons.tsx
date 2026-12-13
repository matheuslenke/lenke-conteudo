import type { SVGProps } from "react"

import type { Format, Platform } from "@/lib/types"
import { Clapperboard, FileText, GalleryHorizontalEnd, Image, Smartphone, Type, Video, type LucideIcon } from "lucide-react"

export function InstagramIcon(props: SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="1em" height="1em" aria-hidden {...props}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".6" fill="currentColor" /></svg>
}

export function LinkedinIcon(props: SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="1em" height="1em" aria-hidden {...props}><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M8 10.5V16M8 7.6v.01M12 16v-5.5M12 13c0-1.5 1-2.5 2.3-2.5S16 11.3 16 13v3" /></svg>
}

export function PlatformIcon({ platform, className }: { platform: Platform; className?: string }) {
  if (platform === "instagram") return <InstagramIcon className={className} />
  if (platform === "linkedin") return <LinkedinIcon className={className} />
  return <span className="inline-flex -space-x-0.5"><InstagramIcon className={className} /><LinkedinIcon className={className} /></span>
}

export const FORMAT_ICON: Record<Format, LucideIcon> = { reel: Clapperboard, carrossel: GalleryHorizontalEnd, post: Image, story: Smartphone, artigo: FileText, texto: Type, video: Video }
