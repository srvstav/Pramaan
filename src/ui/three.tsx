// 3D pictures from Microsoft's Fluent Emoji set (MIT licence, github.com/microsoft/fluentui-emoji),
// resized to 192 px WebP. They carry meaning at a glance so screens need fewer words.
import type { CSSProperties } from 'react'
import type { Key } from '../lib/model'

const files = import.meta.glob('../assets/3d/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export const P3: Record<string, string> = Object.fromEntries(Object.entries(files).map(([p, u]) => [p.split('/').pop()!.replace('.webp', ''), u]))

export type PicName = 'water' | 'reuse' | 'energy' | 'solar' | 'waste' | 'office' | 'houses' | 'home' | 'city' | 'receipt' | 'chart' | 'search' | 'wrench' | 'books' | 'money' | 'coin' | 'bell' | 'check' | 'chat' | 'bulb' | 'shield' | 'phone' | 'bank' | 'key' | 'clipboard' | 'hammer' | 'sparkles' | 'question'

/** One 3D picture. Decorative unless given alt text. */
export function Pic({ n, size, alt = '', className = '', style }: { n: PicName; size?: number; alt?: string; className?: string; style?: CSSProperties }) {
  return <img src={P3[n]} alt={alt} aria-hidden={alt ? undefined : true} className={`p3 ${className}`} width={size} height={size} style={style} draggable={false} loading="lazy" decoding="async" />
}

/** The 3D picture for a measure. */
export const Ind3D = ({ k, size }: { k: Key; size?: number }) => <Pic n={k} size={size} />
