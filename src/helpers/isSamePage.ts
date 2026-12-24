export function isSamePage (left: number | null | undefined, right: number | null | undefined) {
  return left != null && right != null && Number(left) === Number(right);
}
