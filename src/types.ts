export type FileCategory = "pdf" | "image" | "office" | "text" | "unknown";

export interface FileInfo {
  path: string;
  name: string;
  extension: string;
  size: number;
  category: FileCategory;
}

export type CompressionLevel = "fast" | "balanced" | "maximum" | "custom";

export interface CustomParams {
  quality: number;
  max_dim: number;
  deflate_level: number;
}

export interface CompressionResult {
  original_size: number;
  compressed_size: number;
  reduction_percent: number;
  output_path: string;
}

export interface ProgressPayload {
  stage: "analyzing" | "compressing" | "saving";
  percent: number;
  message: string;
}

export type AppState =
  | { step: "idle" }
  | { step: "selected"; file: FileInfo }
  | { step: "compressing"; progress: number; stage: string }
  | { step: "done"; result: CompressionResult }
  | { step: "error"; message: string };
