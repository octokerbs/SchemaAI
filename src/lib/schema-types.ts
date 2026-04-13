export interface SchemaDefinition {
  tables: Table[];
  relations: Relation[];
}

export interface Table {
  id: string;
  name: string;
  columns: Column[];
  position?: { x: number; y: number };
}

export interface Column {
  id: string;
  name: string;
  type: ColumnType;
  primaryKey?: boolean;
  nullable?: boolean;
  unique?: boolean;
  defaultValue?: string;
  references?: {
    tableId: string;
    columnId: string;
  };
}

export type ColumnType =
  | "uuid"
  | "serial"
  | "bigserial"
  | "integer"
  | "bigint"
  | "float"
  | "decimal"
  | "text"
  | "varchar"
  | "boolean"
  | "date"
  | "timestamp"
  | "timestamptz"
  | "json"
  | "jsonb";

export interface Relation {
  id: string;
  name?: string;
  sourceTableId: string;
  sourceColumnId: string;
  targetTableId: string;
  targetColumnId: string;
  type: "one-to-one" | "one-to-many" | "many-to-many";
  onDelete?: "CASCADE" | "SET NULL" | "RESTRICT" | "NO ACTION";
}

export const EMPTY_SCHEMA: SchemaDefinition = {
  tables: [],
  relations: [],
};
