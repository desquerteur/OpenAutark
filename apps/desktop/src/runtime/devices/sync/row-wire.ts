// Row sync wire helpers: validate incoming rows, order writes and bound outgoing batches.
// Owns: table keys and wire order. Never: routes rows or reads a database.
import { TABLE, TABLES } from './tables.ts';
import type { Item } from './rows.ts';

/** Characters of one call (the channel takes frames up to 8 MiB). */
const MAX_CALL = 1_000_000;
export const keyOf = (name: string) => TABLE.get(name)?.key ?? 'id';
const ORDER = new Map(TABLES.map((table, index) => [table.name, index]));

export function chunks(items: Item[]): Item[][] {
  const out: Item[][] = [];
  let current: Item[] = [];
  let size = 0;
  for (const item of items) {
    const length = JSON.stringify(item).length;
    if (current.length && size + length > MAX_CALL) { out.push(current); current = []; size = 0; }
    current.push(item);
    size += length;
  }
  if (current.length) out.push(current);
  return out;
}

export function valid(item: unknown): item is Item {
  const value = item as Item;
  return Boolean(value) && typeof value.t === 'string' && TABLE.has(value.t) && typeof value.id === 'string' && value.id.length <= 200
    && typeof value.at === 'number' && (value.gone === true || (Boolean(value.row) && typeof value.row === 'object' && value.row![keyOf(value.t)] === value.id));
}

export const byOrder = (a: Item, b: Item) => (ORDER.get(a.t)! - ORDER.get(b.t)!) || (Number(a.row?.created_at ?? 0) - Number(b.row?.created_at ?? 0));
