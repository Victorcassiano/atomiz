import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useCallback, useEffect, useState } from 'react';
import type {
  AppState,
  BatchFileItem,
  BatchFileResult,
  CompressionLevel,
  CompressionResult,
  CustomParams,
  FileInfo,
} from '../types';

const defaultCustomParams: CustomParams = {
  quality: 70,
  max_dim: 1920,
  deflate_level: 6,
};

export function useCompressor() {
  const [state, setState] = useState<AppState>({ step: 'idle' });
  const [compressionLevel, setCompressionLevel] = useState<CompressionLevel>('balanced');
  const [customParams, setCustomParams] = useState<CustomParams>(defaultCustomParams);
  const [showHistory, setShowHistory] = useState(false);

  const handleFilesSelected = useCallback((infos: FileInfo[]) => {
    const items: BatchFileItem[] = infos.map((info) => ({
      id: crypto.randomUUID(),
      info,
      status: 'pending' as const,
      progress: 0,
      stage: '',
    }));
    setState({ step: 'selected', files: items });
  }, []);

  // Shell integration: escutar arquivos abertos via file association
  useEffect(() => {
    const loadPaths = async (paths: string[]) => {
      if (paths.length === 0) return;
      try {
        const infos: FileInfo[] = await invoke('get_files_info', { paths });
        const supported = infos.filter((f) => f.category !== 'unknown');
        if (supported.length > 0) {
          handleFilesSelected(supported);
        } else {
          setState({ step: 'error', message: 'Nenhum arquivo suportado encontrado.' });
        }
      } catch (err) {
        console.error('Failed to load files:', err);
      }
    };

    const unlisten = listen<string[]>('file-open-request', (event) => {
      loadPaths(event.payload);
    });

    // Também buscar pending files diretamente (evita perda se evento falhar)
    invoke<string[]>('get_pending_files')
      .then((paths) => loadPaths(paths))
      .catch(() => {});

    return () => {
      unlisten.then((fn) => fn());
    };
  }, [handleFilesSelected]);

  const handleRemoveFile = useCallback((id: string) => {
    setState((prev) => {
      if (prev.step !== 'selected') return prev;
      const files = prev.files.filter((f) => f.id !== id);
      if (files.length === 0) return { step: 'idle' };
      return { ...prev, files };
    });
  }, []);

  const handleFileStart = useCallback((index: number) => {
    setState((prev) => {
      if (prev.step !== 'selected' && prev.step !== 'compressing') return prev;
      const files = [...prev.files];
      files[index] = { ...files[index], status: 'compressing', progress: 0, stage: 'Iniciando...' };
      return { step: 'compressing' as const, files, currentFileIndex: index };
    });
  }, []);

  const handleFileDone = useCallback(
    (index: number, result?: CompressionResult, error?: string) => {
      setState((prev) => {
        if (prev.step !== 'compressing') return prev;
        const files = [...prev.files];
        if (result) {
          files[index] = { ...files[index], status: 'done' as const, progress: 100, result };
        } else {
          files[index] = {
            ...files[index],
            status: 'error' as const,
            error: error ?? 'Erro desconhecido',
          };
        }
        return { ...prev, files };
      });
    },
    []
  );

  const handleBatchComplete = useCallback((results: BatchFileResult[]) => {
    setState((prev) => {
      if (prev.step !== 'compressing' && prev.step !== 'selected') return prev;
      const files = prev.files.map((f, i) => {
        const batchResult = results.find((r) => r.index === i);
        if (!batchResult) return f;
        if ('Ok' in batchResult.result) {
          return { ...f, status: 'done' as const, progress: 100, result: batchResult.result.Ok };
        } else {
          return { ...f, status: 'error' as const, error: batchResult.result.Err };
        }
      });
      return { step: 'done', files };
    });
  }, []);

  const handleRetryFailed = useCallback(() => {
    setState((prev) => {
      if (prev.step !== 'done') return prev;
      const failed = prev.files.filter((f) => f.status === 'error');
      if (failed.length === 0) return prev;
      return {
        step: 'selected',
        files: failed.map((f) => ({
          ...f,
          status: 'pending' as const,
          progress: 0,
          error: undefined,
          result: undefined,
        })),
      };
    });
  }, []);

  const hasVideo = 'files' in state && state.files.some((f) => f.info.category === 'video');

  return {
    state,
    setState,
    compressionLevel,
    setCompressionLevel,
    customParams,
    setCustomParams,
    showHistory,
    setShowHistory,
    handleFilesSelected,
    handleRemoveFile,
    handleFileStart,
    handleFileDone,
    handleBatchComplete,
    handleRetryFailed,
    hasVideo,
  };
}
