import type { SchemaDefinition } from "./schema-types";

/**
 * Build a structured context document from the project state.
 * This acts like a GEMINI.md - persistent context sent with every request
 * so the LLM always has clean, complete understanding of the project.
 */
export function buildProjectContext(
  projectName: string,
  userContext: string,
  schema: SchemaDefinition
): string {
  const sections: string[] = [];

  sections.push(`# Project: ${projectName}`);

  if (userContext.trim()) {
    sections.push(`## Project Context\n${userContext.trim()}`);
  }

  if (schema.tables.length > 0) {
    sections.push(`## Current Schema (${schema.tables.length} tables)`);

    for (const table of schema.tables) {
      const cols = table.columns
        .map((c) => {
          const flags: string[] = [];
          if (c.primaryKey) flags.push("PK");
          if (c.unique) flags.push("UQ");
          if (c.nullable) flags.push("NULL");
          if (c.references) flags.push("FK");
          const flagStr = flags.length > 0 ? ` [${flags.join(", ")}]` : "";
          const defStr = c.defaultValue ? ` DEFAULT ${c.defaultValue}` : "";
          return `  - ${c.name}: ${c.type}${flagStr}${defStr}`;
        })
        .join("\n");

      sections.push(`### ${table.name}\n${cols}`);
    }

    if (schema.relations.length > 0) {
      sections.push("## Relations");
      for (const rel of schema.relations) {
        const srcTable = schema.tables.find((t) => t.id === rel.sourceTableId);
        const tgtTable = schema.tables.find((t) => t.id === rel.targetTableId);
        const srcCol = srcTable?.columns.find((c) => c.id === rel.sourceColumnId);
        const tgtCol = tgtTable?.columns.find((c) => c.id === rel.targetColumnId);
        if (srcTable && tgtTable && srcCol && tgtCol) {
          sections.push(
            `- ${srcTable.name}.${srcCol.name} -> ${tgtTable.name}.${tgtCol.name} (${rel.type}, ON DELETE ${rel.onDelete || "NO ACTION"})`
          );
        }
      }
    }
  }

  return sections.join("\n\n");
}
