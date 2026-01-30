const isFloatVec128 = (arr: unknown): arr is number[] =>
  Array.isArray(arr) &&
  arr.length === 128 &&
  arr.every((x) => Number.isFinite(x));
export { isFloatVec128 };
