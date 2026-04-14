import type { SchemaDefinition } from "./schema-types";

/**
 * Starting from a root table, recursively walk all FK relationships
 * (both outgoing and incoming) up to a given depth and return a filtered
 * schema containing only the tables involved in that "process".
 *
 * depth=1: only direct relations (master + details)
 * depth=2: relations of relations
 * depth=0 or undefined: unlimited (full graph traversal)
 */
export function focusProcess(
  schema: SchemaDefinition,
  rootTableId: string,
  maxDepth: number = 0
): SchemaDefinition {
  const visited = new Set<string>();
  const queue: { id: string; depth: number }[] = [{ id: rootTableId, depth: 0 }];

  while (queue.length > 0) {
    const { id: tableId, depth } = queue.shift()!;
    if (visited.has(tableId)) continue;
    visited.add(tableId);

    // If max depth is set and we've reached it, don't explore further
    if (maxDepth > 0 && depth >= maxDepth) continue;

    const nextDepth = depth + 1;

    // Walk relations array
    for (const rel of schema.relations) {
      // Outgoing: this table has a FK to another table (parent/master)
      if (rel.sourceTableId === tableId && !visited.has(rel.targetTableId)) {
        queue.push({ id: rel.targetTableId, depth: nextDepth });
      }
      // Incoming: another table has a FK to this table (children/details)
      if (rel.targetTableId === tableId && !visited.has(rel.sourceTableId)) {
        queue.push({ id: rel.sourceTableId, depth: nextDepth });
      }
    }

    // Also check column-level references (in case relations array is incomplete)
    const table = schema.tables.find((t) => t.id === tableId);
    if (table) {
      for (const col of table.columns) {
        if (col.references && !visited.has(col.references.tableId)) {
          queue.push({ id: col.references.tableId, depth: nextDepth });
        }
      }
      for (const otherTable of schema.tables) {
        if (visited.has(otherTable.id)) continue;
        for (const col of otherTable.columns) {
          if (col.references?.tableId === tableId) {
            queue.push({ id: otherTable.id, depth: nextDepth });
          }
        }
      }
    }
  }

  const filteredTables = schema.tables.filter((t) => visited.has(t.id));
  const filteredRelations = schema.relations.filter(
    (r) => visited.has(r.sourceTableId) && visited.has(r.targetTableId)
  );

  return { tables: filteredTables, relations: filteredRelations };
}
