import { invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BatchFileItem, FileInfo } from '../types';
import { useCompressAction } from './useCompressAction';

vi.mock('@tauri-apps/plugin-dialog', () => ({
  open: vi.fn(() => Promise.resolve('/tmp/outdir')),
}));
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => Promise.resolve([])),
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(() => Promise.resolve(vi.fn())),
}));

let root: ReturnType<typeof createRoot> | null = null;
let container: HTMLDivElement;
let current: ReturnType<typeof useCompressAction> | null = null;

function Probe() {
  current = useCompressAction();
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

const makeItem = (info: FileInfo): BatchFileItem => ({
  id: 'id-1',
  info,
  status: 'pending',
  progress: 0,
  stage: '',
});

const mockInvoke = vi.mocked(invoke);
const mockOpen = vi.mocked(open);

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  current = null;
  vi.clearAllMocks();
  mockOpen.mockResolvedValue('/tmp/outdir');
  mockInvoke.mockResolvedValue([]);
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

const renderHook = (): ReturnType<typeof useCompressAction> => {
  act(() => {
    root = createRoot(container);
    root.render(<Probe />);
  });
  return current!;
};

const compressBatchFiles = (): Array<{ output_path: string }> => {
  const calls = mockInvoke.mock.calls as unknown as Array<
    [string, { files: Array<{ output_path: string }> }]
  >;
  const call = calls.find((c) => c[0] === 'compress_batch');
  return call ? call[1].files : [];
};

const callbacks = {
  onFileStart: vi.fn(),
  onFileDone: vi.fn(),
  onBatchComplete: vi.fn(),
  onError: vi.fn(),
};

describe('useCompressAction - mapeamento de extensão por categoria', () => {
  it('categoria image com .png mantém .png', async () => {
    const { compress } = renderHook();
    await act(async () => {
      await compress(
        [makeItem(makeInfo({ name: 'foto.png', extension: 'png', category: 'image' }))],
        'balanced',
        undefined,
        callbacks
      );
    });
    expect(compressBatchFiles()[0]?.output_path).toBe('/tmp/outdir/foto_comprimido.png');
  });

  it('categoria image com .webp retorna .jpg', async () => {
    const { compress } = renderHook();
    await act(async () => {
      await compress(
        [makeItem(makeInfo({ name: 'foto.webp', extension: 'webp', category: 'image' }))],
        'balanced',
        undefined,
        callbacks
      );
    });
    expect(compressBatchFiles()[0]?.output_path).toBe('/tmp/outdir/foto_comprimido.jpg');
  });

  it('categoria image com .jpeg retorna .jpg', async () => {
    const { compress } = renderHook();
    await act(async () => {
      await compress(
        [makeItem(makeInfo({ name: 'foto.jpeg', extension: 'jpeg', category: 'image' }))],
        'balanced',
        undefined,
        callbacks
      );
    });
    expect(compressBatchFiles()[0]?.output_path).toBe('/tmp/outdir/foto_comprimido.jpg');
  });

  it('categoria video retorna .mp4', async () => {
    const { compress } = renderHook();
    await act(async () => {
      await compress(
        [makeItem(makeInfo({ name: 'video.mp4', extension: 'mp4', category: 'video' }))],
        'balanced',
        undefined,
        callbacks
      );
    });
    expect(compressBatchFiles()[0]?.output_path).toBe('/tmp/outdir/video_comprimido.mp4');
  });

  it('categoria text retorna .gz', async () => {
    const { compress } = renderHook();
    await act(async () => {
      await compress(
        [makeItem(makeInfo({ name: 'nota.txt', extension: 'txt', category: 'text' }))],
        'balanced',
        undefined,
        callbacks
      );
    });
    expect(compressBatchFiles()[0]?.output_path).toBe('/tmp/outdir/nota_comprimido.gz');
  });

  it('categoria desconhecida mantém extensão original', async () => {
    const { compress } = renderHook();
    await act(async () => {
      await compress(
        [makeItem(makeInfo({ name: 'documento.pdf', extension: 'pdf', category: 'pdf' }))],
        'balanced',
        undefined,
        callbacks
      );
    });
    expect(compressBatchFiles()[0]?.output_path).toBe('/tmp/outdir/documento_comprimido.pdf');
  });
});
