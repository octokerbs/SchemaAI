import type { SchemaDefinition, Relation } from "./schema-types";

/**
 * Ensure every FK column with `references` has a matching entry in the
 * `relations` array. Gemini sometimes creates FK columns but forgets
 * to add the relation — this fills the gap so edges always render.
 */
export function syncRelations(schema: SchemaDefinition): SchemaDefinition {
  const existingRelations = new Set(
    schema.relations.map(
      (r) => `${r.sourceTableId}:${r.sourceColumnId}:${r.targetTableId}:${r.targetColumnId}`
    )
  );

  const newRelations: Relation[] = [];

  for (const table of schema.tables) {
    for (const col of table.columns) {
      if (!col.references) continue;

      const key = `${table.id}:${col.id}:${col.references.tableId}:${col.references.columnId}`;
      if (existingRelations.has(key)) continue;

      // Find the target table to build a readable relation ID
      const targetTable = schema.tables.find(
        (t) => t.id === col.references!.tableId
      );
      const targetCol = targetTable?.columns.find(
        (c) => c.id === col.references!.columnId
      );

      newRelations.push({
        id: `rel_${table.name}_${col.name}_${targetTable?.name || "unknown"}_${targetCol?.name || "id"}`,
        sourceTableId: table.id,
        sourceColumnId: col.id,
        targetTableId: col.references.tableId,
        targetColumnId: col.references.columnId,
        type: "one-to-many",
        onDelete: "CASCADE",
      });

      existingRelations.add(key);
    }
  }

  if (newRelations.length === 0) return schema;

  return {
    ...schema,
    relations: [...schema.relations, ...newRelations],
  };
}
