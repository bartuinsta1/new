import { DEFAULT_CONTENT } from '../src/core/data/content';
import type { Balance, Content } from '../src/core/types';

/** Default content with balance overrides, for focused tests. Tiny test pools skip the min-size rule. */
export function contentWith(balance: Partial<Balance>, extra: Partial<Content> = {}): Content {
  const minPoolSize = balance.minPoolSize ?? (balance.startingPool ? 1 : DEFAULT_CONTENT.balance.minPoolSize);
  return { ...DEFAULT_CONTENT, ...extra, balance: { ...DEFAULT_CONTENT.balance, ...balance, minPoolSize } };
}
