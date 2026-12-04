import { invoke } from '@tauri-apps/api/core';
import { CheckCircle, FolderOpen, TrendingUp } from 'lucide-react';
import type { BatchFileItem } from '../types';
import { formatSize } from '../utils/format';
import Button from './Button';
import FileStatusIcon from './FileStatusIcon';

interface ResultCardProps {
  files: BatchFileItem[];
  onReset: () => void;
  onRetryFailed: () => void;
}

export default function ResultCard({ files, onReset, onRetryFailed }: ResultCardProps) {
  const successes = files.filter((f) => f.status === 'done' && f.result);
  const failures = files.filter((f) => f.status === 'error');
  const totalOriginal = successes.reduce((sum, f) => sum + (f.result?.original_size ?? 0), 0);
  const totalCompressed = successes.reduce((sum, f) => sum + (f.result?.compressed_size ?? 0), 0);
  const totalReduction =
    totalOriginal > 0 ? ((totalOriginal - totalCompressed) / totalOriginal) * 100 : 0;

  const outputDir = successes[0]?.result?.output_path.replace(/[/\\][^/\\]+$/, '');

  const handleOpenFolder = async () => {
    if (outputDir) {
      try {
        await invoke('open_folder', { path: outputDir });
      } catch (err) {
        console.error('Erro ao abrir pasta:', err);
      }
    }
  };

  return (
    <div className="text-center space-y-6 py-4">
      {failures.length > 0 ? (
        <TrendingUp className="w-16 h-16 mx-auto text-amber-500" aria-hidden="true" />
      ) : (
        <CheckCircle className="w-16 h-16 mx-auto text-emerald-500" aria-hidden="true" />
      )}

      <div>
        <h2 className="text-xl font-bold text-gray-800 mb-2">
          {successes.length} arquivo(s) comprimido(s)
          {failures.length > 0 && (
            <span className="text-amber-500"> — {failures.length} com erro</span>
          )}
        </h2>
        {successes.length > 0 && (
          <p className="text-gray-600">
            De <span className="font-semibold">{formatSize(totalOriginal)}</span> para{' '}
            <span className="font-semibold text-emerald-600">{formatSize(totalCompressed)}</span>{' '}
            <span className="font-bold text-emerald-600">({totalReduction.toFixed(0)}% menor)</span>
          </p>
        )}
      </div>

      <div className="text-left space-y-2 max-h-64 overflow-y-auto border-t border-gray-100 pt-4">
        {files.map((f) => (
          <div key={f.id} className="flex items-center gap-2 text-sm min-w-0">
            <FileStatusIcon status={f.status} />
            {f.status === 'done' && f.result ? (
              <>
                <span className="min-w-0 truncate text-gray-600">{f.info.name}</span>
                <span className="text-xs text-gray-400 shrink-0">
                  {formatSize(f.result.original_size)} → {formatSize(f.result.compressed_size)}
                </span>
              </>
            ) : (
              <>
                <span className="min-w-0 truncate text-red-500">{f.info.name}</span>
                <span className="text-xs text-red-400 ml-auto shrink-0 truncate max-w-[200px]">
                  {f.error ?? 'Erro'}
                </span>
              </>
            )}
          </div>
        ))}
      </div>

      <div className="flex gap-3 justify-center flex-wrap">
        {successes.length > 0 && outputDir && (
          <Button
            variant="secondary"
            size="md"
            icon={<FolderOpen className="w-4 h-4" />}
            onClick={handleOpenFolder}
          >
            Abrir pasta
          </Button>
        )}
        {failures.length > 0 && (
          <Button
            variant="danger"
            size="md"
            icon={<TrendingUp className="w-4 h-4" />}
            onClick={onRetryFailed}
          >
            Tentar novamente ({failures.length})
          </Button>
        )}
        <Button variant="primary" size="md" onClick={onReset}>
          Comprimir mais arquivos
        </Button>
      </div>
    </div>
  );
}
