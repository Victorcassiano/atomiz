import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { ask, open } from '@tauri-apps/plugin-dialog';
import { useState } from 'react';
import type {
  BatchFileItem,
  BatchFileResult,
  CompressionLevel,
  CompressionResult,
  CustomParams,
} from '../types';

interface CompressCallbacks {
  onFileStart: (index: number) => void;
  onFileDone: (index: number, result?: CompressionResult, error?: string) => void;
  onBatchComplete: (results: BatchFileResult[]) => void;
  onError: (message: string) => void;
}

export function useCompressAction() {
  const [isLoading, setIsLoading] = useState(false);

  const compress = async (
    files: BatchFileItem[],
    level: CompressionLevel,
    customParams: CustomParams | undefined,
    callbacks: CompressCallbacks
  ) => {
    let outputDir: string | null = null;
    try {
      outputDir = await open({ directory: true });
    } catch {
      callbacks.onError('Erro ao abrir dialog de seleção de pasta.');
      return;
    }
    if (!outputDir) return;

    setIsLoading(true);
    // Resetar flag de cancelamento antes de iniciar
    try {
      await invoke('reset_cancel');
    } catch {
      /* ignore */
    }

    const batchFiles = files.map((f) => {
      const baseName = f.info.name
        .replace(/\.[^.]+$/, '')
        .replace(/[<>:"/\\|?*]/g, '_')
        .replace(/./g, (ch) => (ch.charCodeAt(0) < 0x20 ? '_' : ch));
      // Texto → .gz, vídeo → .mp4, imagem não-PNG → .jpg (evita gravar JPEG com extensão .webp etc.)
      // PNG mantém a extensão original para não quebrar a compressão existente.
      const ext =
        f.info.category === 'text'
          ? 'gz'
          : f.info.category === 'video'
            ? 'mp4'
            : f.info.category === 'image' && f.info.extension.toLowerCase() !== 'png'
              ? 'jpg'
              : f.info.extension;
      const output_path = `${outputDir}/${baseName}_comprimido.${ext}`;
      return { input_path: f.info.path, output_path };
    });

    // Verificar sobrescrita real via Rust (mais confiável que checagem JS)
    try {
      const paths: string[] = batchFiles.map((f) => f.output_path);
      const exists: boolean[] = await invoke('check_files_exist', { paths });
      if (exists.some(Boolean)) {
        const overwrite = await ask(
          `Já existem arquivos com o sufixo _comprimido na pasta escolhida. Deseja sobrescrever?`,
          { title: 'Arquivos existentes', kind: 'warning' }
        );
        if (!overwrite) {
          setIsLoading(false);
          return;
        }
      }
    } catch {
      // Se falhar, prossegue normalmente (overwrite será feito pelo rename)
    }

    let unlistenBatch: (() => void) | undefined;
    let unlistenProgress: (() => void) | undefined;
    try {
      unlistenBatch = await listen<{
        type: string;
        file_index: number;
        total: number;
        result?: CompressionResult;
        error?: string;
      }>('batch-progress', (event) => {
        if (event.payload.type === 'file_start') {
          callbacks.onFileStart(event.payload.file_index);
        } else if (event.payload.type === 'file_done' && event.payload.result) {
          callbacks.onFileDone(event.payload.file_index, event.payload.result);
        } else if (event.payload.type === 'file_error' && event.payload.error) {
          callbacks.onFileDone(event.payload.file_index, undefined, event.payload.error);
        }
      });

      unlistenProgress = await listen<{ stage: string; percent: number; message: string }>(
        'compression-progress',
        (event) => {
          const { percent, message } = event.payload;
          window.dispatchEvent(
            new CustomEvent('progress-update', { detail: { percent, message } })
          );
        }
      );

      const rawResults: {
        index: number;
        result:
          | {
              Ok: {
                original_size: number;
                compressed_size: number;
                reduction_percent: number;
                output_path: string;
                original_path: string;
              };
            }
          | { Err: string };
      }[] = await invoke('compress_batch', {
        files: batchFiles,
        level,
        customParams: customParams ?? null,
      });

      const results: BatchFileResult[] = rawResults.map((r) => ({
        index: r.index,
        result: 'Ok' in r.result ? { Ok: r.result.Ok } : { Err: r.result.Err },
      }));

      callbacks.onBatchComplete(results);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : typeof err === 'string'
            ? err
            : 'Erro desconhecido ao comprimir arquivos.';
      callbacks.onError(message);
    } finally {
      unlistenBatch?.();
      unlistenProgress?.();
      setIsLoading(false);
    }
  };

  return { isLoading, compress };
}
