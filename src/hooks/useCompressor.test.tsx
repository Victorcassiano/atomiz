import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FileInfo } from '../types';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => Promise.resolve(undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(() => Promise.resolve(vi.fn())),
}));

import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useCompressor } from './useCompressor';

let root: ReturnType<typeof createRoot> | null = null;
let container: HTMLDivElement;
let current: ReturnType<typeof useCompressor> | null = null;

function Probe() {
  current = useCompressor();
  return null;
}

const makeInfo = (overrides: Partial<FileInfo> = {}): FileInfo => ({
  path: '/tmp/arquivo.jpg',
  name: 'arquivo.jpg',
  extension: 'jpg',
  size: 1024,
  category: 'image',
  ...overrides,
});

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  current = null;
  vi.clearAllMocks();
});

afterEach(() => {
  if (root) {
    const currentRoot = root;
    act(() => {
      currentRoot.unmount();
    });
  }
  document.body.removeChild(container);
  root = null;
});

const renderHook = (): ReturnType<typeof useCompressor> => {
  act(() => {
    root = createRoot(container);
    root.render(<Probe />);
  });
  return current!;
};

const stateOf = (hook: ReturnType<typeof useCompressor>) => hook.state as any;

describe('useCompressor', () => {
  it("deve selecionar arquivos e avançar para step 'selected' com ids gerados", () => {
    const { handleFilesSelected } = renderHook();
    const infos: FileInfo[] = [makeInfo(), makeInfo({ name: 'outro.png' })];

    act(() => {
      handleFilesSelected(infos);
    });

    expect(stateOf(current!).step).toBe('selected');
    expect(stateOf(current!).files).toHaveLength(2);
    expect(stateOf(current!).files[0].status).toBe('pending');
    expect(stateOf(current!).files[0].progress).toBe(0);
    expect(stateOf(current!).files[0].id).toBeDefined();
    expect(stateOf(current!).files[1].id).not.toBe(stateOf(current!).files[0].id);

    // Tauri API deve ter sido isolado (não falha sem mock real)
    expect(invoke).toBeDefined();
    expect(listen).toBeDefined();
  });

  it("deve remover arquivo da fila e voltar para 'idle' quando esvaziar", () => {
    const { handleFilesSelected, handleRemoveFile } = renderHook();
    const infos: FileInfo[] = [
      makeInfo(),
      makeInfo({ name: 'b.jpg' }),
      makeInfo({ name: 'c.jpg' }),
    ];

    act(() => {
      handleFilesSelected(infos);
    });
    const idParaRemover = stateOf(current!).files[1].id;

    act(() => {
      handleRemoveFile(idParaRemover);
    });

    const state = stateOf(current!);
    expect(state.step).toBe('selected');
    expect(state.files).toHaveLength(2);
    expect(state.files.some((f: any) => f.id === idParaRemover)).toBe(false);

    // Remove o restante até esvaziar -> idle
    act(() => {
      handleRemoveFile(state.files[0].id);
      handleRemoveFile(state.files[1].id);
    });
    expect(stateOf(current!).step).toBe('idle');
  });

  it("deve avançar para 'compressing', concluir com progresso 100 e marcar erro", () => {
    const { handleFilesSelected, handleFileStart, handleFileDone } = renderHook();
    act(() => {
      handleFilesSelected([makeInfo()]);
    });

    act(() => {
      handleFileStart(0);
    });
    expect(stateOf(current!).step).toBe('compressing');
    expect(stateOf(current!).currentFileIndex).toBe(0);
    expect(stateOf(current!).files[0].status).toBe('compressing');
    expect(stateOf(current!).files[0].stage).toBe('Iniciando...');

    const result = {
      original_size: 1024,
      compressed_size: 512,
      reduction_percent: 50,
      output_path: '/tmp/arquivo.out.jpg',
      original_path: '/tmp/arquivo.jpg',
    };
    act(() => {
      handleFileDone(0, result);
    });
    expect(stateOf(current!).files[0].status).toBe('done');
    expect(stateOf(current!).files[0].progress).toBe(100);
    expect(stateOf(current!).files[0].result).toEqual(result);

    // Caminho de erro
    act(() => {
      handleFilesSelected([makeInfo({ name: 'erro.jpg' })]);
      handleFileStart(0);
      handleFileDone(0, undefined, 'Falha na compressão');
    });
    expect(stateOf(current!).files[0].status).toBe('error');
    expect(stateOf(current!).files[0].error).toBe('Falha na compressão');
  });

  it("deve concluir lote e permitir retry apenas de 'done', redefinindo falhas para pending", () => {
    const {
      handleFilesSelected,
      handleFileStart,
      handleFileDone,
      handleBatchComplete,
      handleRetryFailed,
    } = renderHook();

    act(() => {
      handleFilesSelected([makeInfo(), makeInfo({ name: 'b.jpg' })]);
    });
    act(() => {
      handleFileStart(0);
      handleFileDone(0, undefined, 'Falha arquivo A');
    });
    act(() => {
      handleFileStart(1);
      handleFileDone(1, {
        original_size: 2048,
        compressed_size: 1024,
        reduction_percent: 50,
        output_path: '/tmp/b.out.jpg',
        original_path: '/tmp/b.jpg',
      });
    });
    act(() => {
      handleBatchComplete([
        { index: 0, result: { Err: 'Falha arquivo A' } },
        {
          index: 1,
          result: {
            Ok: {
              original_size: 2048,
              compressed_size: 1024,
              reduction_percent: 50,
              output_path: '/tmp/b.out.jpg',
              original_path: '/tmp/b.jpg',
            },
          },
        },
      ]);
    });

    expect(stateOf(current!).step).toBe('done');
    expect(stateOf(current!).files[0].status).toBe('error');
    expect(stateOf(current!).files[1].status).toBe('done');

    // Com falha -> volta para 'selected', mantendo apenas o arquivo falho redefinido
    act(() => {
      handleRetryFailed();
    });
    const retry = stateOf(current!);
    expect(retry.step).toBe('selected');
    // O arquivo bem-sucedido e descartado; resta apenas o falho redefinido
    expect(retry.files).toHaveLength(1);
    expect(retry.files[0].status).toBe('pending');
    expect(retry.files[0].progress).toBe(0);
    expect(retry.files[0].error).toBeUndefined();
    expect(retry.files[0].result).toBeUndefined();
    expect(retry.files[0].info.name).toBe('arquivo.jpg'); // arquivo A (falha)
  });

  it("retry em 'done' sem falhas nao altera o estado", () => {
    const {
      handleFilesSelected,
      handleFileStart,
      handleFileDone,
      handleBatchComplete,
      handleRetryFailed,
    } = renderHook();

    act(() => {
      handleFilesSelected([makeInfo()]);
    });
    act(() => {
      handleFileStart(0);
      handleFileDone(0, {
        original_size: 100,
        compressed_size: 50,
        reduction_percent: 50,
        output_path: '/tmp/x.out.jpg',
        original_path: '/tmp/x.jpg',
      });
    });
    act(() => {
      handleBatchComplete([
        {
          index: 0,
          result: {
            Ok: {
              original_size: 100,
              compressed_size: 50,
              reduction_percent: 50,
              output_path: '/tmp/x.out.jpg',
              original_path: '/tmp/x.jpg',
            },
          },
        },
      ]);
    });

    expect(stateOf(current!).step).toBe('done');
    const antes = stateOf(current!);
    act(() => {
      handleRetryFailed();
    });
    // Sem arquivos com erro -> retorno precoce, estado inalterado
    expect(stateOf(current!)).toEqual(antes);
  });
});
