export type FileCategory = 'pdf' | 'image' | 'office' | 'text' | 'video' | 'unknown';

export interface FileInfo {
  path: string;
  name: string;
  extension: string;
  size: number;
  category: FileCategory;
}

export type CompressionLevel = 'fast' | 'balanced' | 'maximum' | 'custom';

export interface CustomParams {
  quality: number;
  max_dim: number;
  deflate_level: number;
  video_max_dim?: number;
}

export interface CompressionResult {
  original_size: number;
  compressed_size: number;
  reduction_percent: number;
  output_path: string;
  original_path: string;
}

export interface BatchFileItem {
  id: string;
  info: FileInfo;
  status: 'pending' | 'compressing' | 'done' | 'error';
  progress: number;
  stage: string;
  result?: CompressionResult;
  error?: string;
}

export interface BatchFileResult {
  index: number;
  result: { Ok: CompressionResult } | { Err: string };
}

export type AppState =
  | { step: 'idle' }
  | { step: 'selected'; files: BatchFileItem[] }
  | { step: 'compressing'; files: BatchFileItem[]; currentFileIndex: number }
  | { step: 'done'; files: BatchFileItem[] }
  | { step: 'error'; message: string };

export interface HistoryRecord {
  timestamp: number;
  input_path: string;
  output_path: string;
  original_size: number;
  compressed_size: number;
  reduction_percent: number;
  level: string;
  category: string;
}
