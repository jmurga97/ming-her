// A Worker deployed before the migration that adds its totals counts the rows, as it did before those tables existed.
export async function untilMigrated<T>(totals: PromiseLike<T>, count: () => PromiseLike<T>): Promise<T> {
  try {
    return await totals;
  } catch (error) {
    // Only a missing table: a busy database must not get the full scan as well.
    if (!(error instanceof Error && String(error.cause).includes("no such table"))) throw error;
    return count();
  }
}
