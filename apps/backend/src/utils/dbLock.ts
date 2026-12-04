/**
 * Applies PostgreSQL row-level locking (SELECT ... FOR UPDATE) when supported by the Knex query builder.
 */
export function lockForUpdate<T>(query: T): T {
  if (query && typeof (query as any).forUpdate === "function") {
    return (query as any).forUpdate();
  }
  return query;
}
