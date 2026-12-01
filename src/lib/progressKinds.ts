// From the one-letter kind of a mistake (lib/progressStats) back to its category (lib/weakness).
import { KIND, type Kind } from './progressStats'
import type { Category } from './weakness'

const CAT_OF = Object.fromEntries(Object.entries(KIND).map(([c, k]) => [k, c])) as Record<Kind, Category>
export const categoryOf = (k: Kind): Category => CAT_OF[k]
