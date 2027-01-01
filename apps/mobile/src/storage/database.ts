// Startup owns a dedicated connection until the schema and local identity are committed.
export interface Database {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...params: (number | string)[]): Promise<unknown>;
  getFirstAsync<T>(sql: string, ...params: (number | string)[]): Promise<T | null>;
  getAllAsync<T>(sql: string, ...params: (number | string)[]): Promise<T[]>;
  closeAsync(): Promise<void>;
}
