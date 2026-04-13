import type { SchemaDefinition, Table, Relation, ColumnType } from "./schema-types";

export type SqlDialect = "postgresql" | "sqlserver" | "mysql";

const TYPE_MAP: Record<ColumnType, Record<SqlDialect, string>> = {
  uuid:        { postgresql: "UUID",              sqlserver: "UNIQUEIDENTIFIER",    mysql: "CHAR(36)" },
  serial:      { postgresql: "SERIAL",            sqlserver: "INT IDENTITY(1,1)",   mysql: "INT AUTO_INCREMENT" },
  bigserial:   { postgresql: "BIGSERIAL",         sqlserver: "BIGINT IDENTITY(1,1)", mysql: "BIGINT AUTO_INCREMENT" },
  integer:     { postgresql: "INTEGER",           sqlserver: "INT",                 mysql: "INT" },
  bigint:      { postgresql: "BIGINT",            sqlserver: "BIGINT",              mysql: "BIGINT" },
  float:       { postgresql: "DOUBLE PRECISION",  sqlserver: "FLOAT",               mysql: "DOUBLE" },
  decimal:     { postgresql: "DECIMAL",           sqlserver: "DECIMAL",             mysql: "DECIMAL" },
  text:        { postgresql: "TEXT",              sqlserver: "NVARCHAR(MAX)",       mysql: "TEXT" },
  varchar:     { postgresql: "VARCHAR(255)",      sqlserver: "NVARCHAR(255)",       mysql: "VARCHAR(255)" },
  boolean:     { postgresql: "BOOLEAN",           sqlserver: "BIT",                 mysql: "TINYINT(1)" },
  date:        { postgresql: "DATE",              sqlserver: "DATE",                mysql: "DATE" },
  timestamp:   { postgresql: "TIMESTAMP",         sqlserver: "DATETIME2",           mysql: "DATETIME" },
  timestamptz: { postgresql: "TIMESTAMPTZ",       sqlserver: "DATETIMEOFFSET",      mysql: "TIMESTAMP" },
  json:        { postgresql: "JSON",              sqlserver: "NVARCHAR(MAX)",       mysql: "JSON" },
  jsonb:       { postgresql: "JSONB",             sqlserver: "NVARCHAR(MAX)",       mysql: "JSON" },
};

const DEFAULT_MAP: Record<string, Record<SqlDialect, string>> = {
  "gen_random_uuid()": { postgresql: "gen_random_uuid()", sqlserver: "NEWID()",  mysql: "UUID()" },
  "now()":             { postgresql: "NOW()",             sqlserver: "GETDATE()", mysql: "NOW()" },
};

function mapType(type: ColumnType, dialect: SqlDialect): string {
  return TYPE_MAP[type]?.[dialect] || type.toUpperCase();
}

function mapDefault(defaultValue: string, dialect: SqlDialect): string {
  const mapped = DEFAULT_MAP[defaultValue.toLowerCase()];
  return mapped?.[dialect] || defaultValue;
}

function quoteIdent(name: string, dialect: SqlDialect): string {
  if (dialect === "sqlserver") return `[${name}]`;
  if (dialect === "mysql") return `\`${name}\``;
  return `"${name}"`;
}

function isAutoIncrement(type: ColumnType): boolean {
  return type === "serial" || type === "bigserial";
}

export function generateTableSQL(
  table: Table,
  allTables: Table[],
  relations: Relation[],
  dialect: SqlDialect
): string {
  const lines: string[] = [];
  const tableName = quoteIdent(table.name, dialect);

  lines.push(`CREATE TABLE ${tableName} (`);

  const columnLines: string[] = [];
  for (const col of table.columns) {
    let line = `  ${quoteIdent(col.name, dialect)} ${mapType(col.type, dialect)}`;

    // For serial types in non-postgres, the IDENTITY/AUTO_INCREMENT is in the type itself
    if (col.primaryKey && !isAutoIncrement(col.type)) {
      line += " PRIMARY KEY";
    }
    if (col.primaryKey && isAutoIncrement(col.type)) {
      if (dialect === "postgresql") {
        line += " PRIMARY KEY";
      } else {
        line += " PRIMARY KEY";
      }
    }

    if (!col.nullable && !col.primaryKey) line += " NOT NULL";
    if (col.unique && !col.primaryKey) line += " UNIQUE";

    if (col.defaultValue && !isAutoIncrement(col.type)) {
      line += ` DEFAULT ${mapDefault(col.defaultValue, dialect)}`;
    }

    columnLines.push(line);
  }

  // Foreign key constraints
  const tableRelations = relations.filter(
    (r) => r.sourceTableId === table.id
  );
  for (const rel of tableRelations) {
    const sourceCol = table.columns.find((c) => c.id === rel.sourceColumnId);
    const targetTable = allTables.find((t) => t.id === rel.targetTableId);
    const targetCol = targetTable?.columns.find(
      (c) => c.id === rel.targetColumnId
    );

    if (sourceCol && targetTable && targetCol) {
      columnLines.push(
        `  CONSTRAINT ${quoteIdent(`fk_${table.name}_${sourceCol.name}`, dialect)} FOREIGN KEY (${quoteIdent(sourceCol.name, dialect)}) REFERENCES ${quoteIdent(targetTable.name, dialect)}(${quoteIdent(targetCol.name, dialect)}) ON DELETE ${rel.onDelete || "NO ACTION"}`
      );
    }
  }

  lines.push(columnLines.join(",\n"));
  lines.push(");");

  return lines.join("\n");
}

// Topological sort: tables with no FK dependencies come first
export function topologicalSort(
  tables: Table[],
  relations: Relation[]
): Table[] {
  const tableMap = new Map(tables.map((t) => [t.id, t]));
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  tables.forEach((t) => {
    inDegree.set(t.id, 0);
    adj.set(t.id, []);
  });

  relations.forEach((r) => {
    // sourceTable depends on targetTable
    inDegree.set(r.sourceTableId, (inDegree.get(r.sourceTableId) || 0) + 1);
    adj.get(r.targetTableId)?.push(r.sourceTableId);
  });

  const queue: string[] = [];
  inDegree.forEach((deg, id) => {
    if (deg === 0) queue.push(id);
  });

  const sorted: Table[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    const table = tableMap.get(id);
    if (table) sorted.push(table);

    for (const neighbor of adj.get(id) || []) {
      const newDeg = (inDegree.get(neighbor) || 1) - 1;
      inDegree.set(neighbor, newDeg);
      if (newDeg === 0) queue.push(neighbor);
    }
  }

  // If there's a cycle, add remaining tables at the end
  tables.forEach((t) => {
    if (!sorted.find((s) => s.id === t.id)) {
      sorted.push(t);
    }
  });

  return sorted;
}

export function generateAllSQL(
  schema: SchemaDefinition,
  dialect: SqlDialect
): { filename: string; content: string }[] {
  const sorted = topologicalSort(schema.tables, schema.relations);

  return sorted.map((table, i) => ({
    filename: `${String(i + 1).padStart(3, "0")}_create_${table.name}.sql`,
    content: generateTableSQL(
      table,
      schema.tables,
      schema.relations,
      dialect
    ),
  }));
}
