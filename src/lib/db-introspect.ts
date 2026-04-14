import type { SchemaDefinition, Table, Column, Relation, ColumnType } from "./schema-types";

export type DbDriver = "postgresql" | "mssql";

export interface DbConnectionConfig {
  driver: DbDriver;
  host: string;
  port?: number;
  database: string;
  username: string;
  password: string;
  schema?: string; // defaults to "public" for postgres, "dbo" for mssql
}

interface RawColumn {
  table_name: string;
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
}

interface RawPK {
  table_name: string;
  column_name: string;
}

interface RawFK {
  source_table: string;
  source_column: string;
  target_table: string;
  target_column: string;
  constraint_name: string;
  delete_rule: string;
}

interface RawUnique {
  table_name: string;
  column_name: string;
}

// Map SQL types to our abstract types
function mapSqlType(sqlType: string): ColumnType {
  const t = sqlType.toLowerCase();
  if (t.includes("uuid") || t === "uniqueidentifier") return "uuid";
  if (t === "serial" || t === "int identity") return "serial";
  if (t === "bigserial" || t === "bigint identity") return "bigserial";
  if (t.includes("bigint")) return "bigint";
  if (t.includes("int")) return "integer";
  if (t.includes("float") || t.includes("double") || t === "real") return "float";
  if (t.includes("decimal") || t.includes("numeric") || t === "money") return "decimal";
  if (t.includes("bool") || t === "bit") return "boolean";
  if (t === "date") return "date";
  if (t.includes("timestamp") || t.includes("datetime")) return "timestamptz";
  if (t.includes("json")) return "jsonb";
  if (t.includes("varchar") || t.includes("nvarchar") || t.includes("character varying")) return "varchar";
  if (t.includes("text") || t.includes("ntext") || t.includes("char")) return "text";
  return "text";
}

async function introspectPostgres(config: DbConnectionConfig): Promise<SchemaDefinition> {
  const { Pool } = await import("pg");
  const pool = new Pool({
    host: config.host,
    port: config.port || 5432,
    database: config.database,
    user: config.username,
    password: config.password,
  });

  const dbSchema = config.schema || "public";

  try {
    // Get tables
    const tablesResult = await pool.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = $1 AND table_type = 'BASE TABLE'
       ORDER BY table_name`,
      [dbSchema]
    );
    const tableNames: string[] = tablesResult.rows.map((r: { table_name: string }) => r.table_name);

    // Get columns
    const columnsResult = await pool.query(
      `SELECT table_name, column_name, data_type, is_nullable, column_default
       FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = ANY($2)
       ORDER BY table_name, ordinal_position`,
      [dbSchema, tableNames]
    );
    const rawColumns: RawColumn[] = columnsResult.rows;

    // Get primary keys
    const pkResult = await pool.query(
      `SELECT kcu.table_name, kcu.column_name
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
       WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_schema = $1`,
      [dbSchema]
    );
    const rawPKs: RawPK[] = pkResult.rows;

    // Get foreign keys
    const fkResult = await pool.query(
      `SELECT
         kcu.table_name AS source_table,
         kcu.column_name AS source_column,
         ccu.table_name AS target_table,
         ccu.column_name AS target_column,
         tc.constraint_name,
         rc.delete_rule
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
       JOIN information_schema.constraint_column_usage ccu
         ON tc.constraint_name = ccu.constraint_name AND tc.table_schema = ccu.table_schema
       LEFT JOIN information_schema.referential_constraints rc
         ON tc.constraint_name = rc.constraint_name AND tc.table_schema = rc.constraint_schema
       WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = $1`,
      [dbSchema]
    );
    const rawFKs: RawFK[] = fkResult.rows;

    // Get unique constraints
    const uqResult = await pool.query(
      `SELECT kcu.table_name, kcu.column_name
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
       WHERE tc.constraint_type = 'UNIQUE' AND tc.table_schema = $1`,
      [dbSchema]
    );
    const rawUniques: RawUnique[] = uqResult.rows;

    return buildSchema(tableNames, rawColumns, rawPKs, rawFKs, rawUniques);
  } finally {
    await pool.end();
  }
}

async function introspectMssql(config: DbConnectionConfig): Promise<SchemaDefinition> {
  const sql = await import("mssql");
  const dbSchema = config.schema || "dbo";

  const pool = await sql.default.connect({
    server: config.host,
    port: config.port || 1433,
    database: config.database,
    user: config.username,
    password: config.password,
    options: {
      encrypt: false,
      trustServerCertificate: true,
    },
  });

  try {
    const tablesResult = await pool.request().query(
      `SELECT TABLE_NAME as table_name FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = '${dbSchema}' AND TABLE_TYPE = 'BASE TABLE'
       ORDER BY TABLE_NAME`
    );
    const tableNames: string[] = tablesResult.recordset.map((r: { table_name: string }) => r.table_name);

    const columnsResult = await pool.request().query(
      `SELECT TABLE_NAME as table_name, COLUMN_NAME as column_name,
              DATA_TYPE as data_type, IS_NULLABLE as is_nullable, COLUMN_DEFAULT as column_default
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = '${dbSchema}' AND TABLE_NAME IN (${tableNames.map((n) => `'${n}'`).join(",")})
       ORDER BY TABLE_NAME, ORDINAL_POSITION`
    );
    const rawColumns: RawColumn[] = columnsResult.recordset;

    const pkResult = await pool.request().query(
      `SELECT kcu.TABLE_NAME as table_name, kcu.COLUMN_NAME as column_name
       FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
       JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu
         ON tc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME AND tc.TABLE_SCHEMA = kcu.TABLE_SCHEMA
       WHERE tc.CONSTRAINT_TYPE = 'PRIMARY KEY' AND tc.TABLE_SCHEMA = '${dbSchema}'`
    );
    const rawPKs: RawPK[] = pkResult.recordset;

    const fkResult = await pool.request().query(
      `SELECT
         fk_col.TABLE_NAME AS source_table,
         fk_col.COLUMN_NAME AS source_column,
         pk_col.TABLE_NAME AS target_table,
         pk_col.COLUMN_NAME AS target_column,
         fk.name AS constraint_name,
         fk.delete_referential_action_desc AS delete_rule
       FROM sys.foreign_keys fk
       JOIN sys.foreign_key_columns fkc ON fk.object_id = fkc.constraint_object_id
       JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE fk_col
         ON fk.name = fk_col.CONSTRAINT_NAME AND fk_col.TABLE_SCHEMA = '${dbSchema}'
       JOIN sys.columns pk_c ON fkc.referenced_object_id = pk_c.object_id AND fkc.referenced_column_id = pk_c.column_id
       JOIN sys.tables pk_t ON fkc.referenced_object_id = pk_t.object_id
       CROSS APPLY (SELECT pk_t.name AS TABLE_NAME, pk_c.name AS COLUMN_NAME) pk_col
       WHERE SCHEMA_NAME(fk.schema_id) = '${dbSchema}'`
    );
    const rawFKs: RawFK[] = fkResult.recordset;

    const uqResult = await pool.request().query(
      `SELECT kcu.TABLE_NAME as table_name, kcu.COLUMN_NAME as column_name
       FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
       JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu
         ON tc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME AND tc.TABLE_SCHEMA = kcu.TABLE_SCHEMA
       WHERE tc.CONSTRAINT_TYPE = 'UNIQUE' AND tc.TABLE_SCHEMA = '${dbSchema}'`
    );
    const rawUniques: RawUnique[] = uqResult.recordset;

    return buildSchema(tableNames, rawColumns, rawPKs, rawFKs, rawUniques);
  } finally {
    await pool.close();
  }
}

function buildSchema(
  tableNames: string[],
  rawColumns: RawColumn[],
  rawPKs: RawPK[],
  rawFKs: RawFK[],
  rawUniques: RawUnique[]
): SchemaDefinition {
  const pkSet = new Set(rawPKs.map((pk) => `${pk.table_name}.${pk.column_name}`));
  const uqSet = new Set(rawUniques.map((u) => `${u.table_name}.${u.column_name}`));
  const fkMap = new Map<string, RawFK>();
  for (const fk of rawFKs) {
    fkMap.set(`${fk.source_table}.${fk.source_column}`, fk);
  }

  const tables: Table[] = tableNames.map((tableName) => {
    const cols = rawColumns.filter((c) => c.table_name === tableName);
    const columns: Column[] = cols.map((col) => {
      const isPK = pkSet.has(`${tableName}.${col.column_name}`);
      const isUnique = uqSet.has(`${tableName}.${col.column_name}`);
      const fk = fkMap.get(`${tableName}.${col.column_name}`);

      const column: Column = {
        id: `col_${tableName}_${col.column_name}`,
        name: col.column_name,
        type: mapSqlType(col.data_type),
        primaryKey: isPK,
        nullable: col.is_nullable === "YES",
        unique: isUnique,
      };

      if (col.column_default) {
        column.defaultValue = col.column_default;
      }

      if (fk) {
        column.references = {
          tableId: `tbl_${fk.target_table}`,
          columnId: `col_${fk.target_table}_${fk.target_column}`,
        };
      }

      return column;
    });

    return {
      id: `tbl_${tableName}`,
      name: tableName,
      columns,
    };
  });

  // Build relations from FK metadata
  const relations: Relation[] = rawFKs
    .filter((fk) => tableNames.includes(fk.source_table) && tableNames.includes(fk.target_table))
    .map((fk) => {
      const deleteRule = (fk.delete_rule || "NO ACTION").replace(/ /g, "_");
      const onDelete = (
        { CASCADE: "CASCADE", SET_NULL: "SET NULL", RESTRICT: "RESTRICT", SET_DEFAULT: "NO ACTION", NO_ACTION: "NO ACTION" } as Record<string, string>
      )[deleteRule] || "NO ACTION";

      return {
        id: `rel_${fk.source_table}_${fk.source_column}_${fk.target_table}_${fk.target_column}`,
        sourceTableId: `tbl_${fk.source_table}`,
        sourceColumnId: `col_${fk.source_table}_${fk.source_column}`,
        targetTableId: `tbl_${fk.target_table}`,
        targetColumnId: `col_${fk.target_table}_${fk.target_column}`,
        type: "one-to-many" as const,
        onDelete: onDelete as Relation["onDelete"],
      };
    });

  return { tables, relations };
}

export async function introspectDatabase(config: DbConnectionConfig): Promise<SchemaDefinition> {
  switch (config.driver) {
    case "postgresql":
      return introspectPostgres(config);
    case "mssql":
      return introspectMssql(config);
    default:
      throw new Error(`Unsupported driver: ${config.driver}`);
  }
}
