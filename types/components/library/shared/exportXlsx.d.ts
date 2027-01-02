import { type ExportColumn } from './exportData';
export interface ExportXlsxOptions {
    sheetName?: string;
}
export declare function exportXlsxBlob<T>(rows: readonly T[], columns: readonly ExportColumn<T>[], options?: ExportXlsxOptions): Promise<Blob>;
export declare function exportXlsx<T>(rows: readonly T[], columns: readonly ExportColumn<T>[], filename: string, options?: ExportXlsxOptions): Promise<void>;
