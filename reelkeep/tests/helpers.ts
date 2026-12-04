import { DEFAULT_CONTENT } from '../src/core/data/content';
import type { Balance, Content } from '../src/core/types';

/** Default content with balance overrides, for focused tests. */
export function contentWith(balance: Partial<Balance>, extra: Partial<Content> = {}): Content {
  return { ...DEFAULT_CONTENT, ...extra, balance: { ...DEFAULT_CONTENT.balance, ...balance } };
}
