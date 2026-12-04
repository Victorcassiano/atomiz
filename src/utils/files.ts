import { invoke } from '@tauri-apps/api/core';
import type { FileInfo } from '../types';

export async function getSupportedFiles(paths: string[]): Promise<{
  supported: FileInfo[];
  unsupportedCount: number;
}> {
  const infos: FileInfo[] = await invoke('get_files_info', { paths });
  const supported = infos.filter((f) => f.category !== 'unknown');
  return { supported, unsupportedCount: infos.length - supported.length };
}
