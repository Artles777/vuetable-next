export interface VuetableLocalSortDescriptor {
  field: string;
  sortField?: string | null;
  direction: "asc" | "desc";
}

interface DecoratedRow<Row> {
  row: Row;
  index: number;
  keys: unknown[];
}

const missing = Symbol("missing");

export function readLocalSortValue (row: unknown, path: string): unknown {
  if (!path) return missing;
  let value: any = row;
  for (const key of path.split(".")) {
    if (value === null || value === undefined) return missing;
    value = value[key];
  }
  return value === null || value === undefined ? missing : value;
}

function rank (value: unknown): number {
  if (typeof value === "number" || typeof value === "bigint" || typeof value === "boolean" || value instanceof Date) return 0;
  if (typeof value === "string") return 1;
  return 2;
}

function numeric (value: unknown): number | bigint {
  if (value instanceof Date) return value.getTime();
  if (typeof value === "boolean") return value ? 1 : 0;
  return value as number | bigint;
}

function isMissing (value: unknown) {
  return value === missing || (typeof value === "number" && Number.isNaN(value)) || (value instanceof Date && Number.isNaN(value.getTime()));
}

export function compareLocalSortValues (left: unknown, right: unknown): number {
  const leftMissing = isMissing(left);
  const rightMissing = isMissing(right);
  if (leftMissing || rightMissing) return leftMissing === rightMissing ? 0 : leftMissing ? 1 : -1;
  const leftRank = rank(left);
  const rightRank = rank(right);
  if (leftRank !== rightRank) return leftRank - rightRank;
  const leftValue = leftRank === 0 ? numeric(left) : leftRank === 1 ? left as string : String(left);
  const rightValue = rightRank === 0 ? numeric(right) : rightRank === 1 ? right as string : String(right);
  return leftValue < rightValue ? -1 : leftValue > rightValue ? 1 : 0;
}

export function sortLocalRows<Row> (rows: readonly Row[], order: readonly VuetableLocalSortDescriptor[]): Row[] {
  const descriptors = order.filter(item => item && (item.sortField || item.field));
  if (descriptors.length === 0) return rows.slice();
  const decorated: DecoratedRow<Row>[] = rows.map((row, index) => ({
    row,
    index,
    keys: descriptors.map(item => readLocalSortValue(row, (item.sortField || item.field) as string))
  }));
  decorated.sort((left, right) => {
    for (let position = 0; position < descriptors.length; position++) {
      const comparison = compareLocalSortValues(left.keys[position], right.keys[position]);
      if (comparison !== 0) return descriptors[position].direction === "desc" ? -comparison : comparison;
    }
    return left.index - right.index;
  });
  return decorated.map(item => item.row);
}
