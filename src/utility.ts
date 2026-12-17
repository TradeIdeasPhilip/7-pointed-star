// TODO allEqual() should be promoted to phil-lib

/**
 * 
 * @param items Items that should all be identical.
 * @returns One of the items.
 * @throws If the list is empty or not all of the items are ===.
 */
export function allEqual<T>(items: readonly T[]) {
  if (items.length == 0) {
    throw new Error("wtf");
  }
  const result = items[0];
  items.forEach((value) => {
    if (value !== result) {
      throw new Error("wtf");
    }
  });
  return result;
}

