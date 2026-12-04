import { invoke } from '@tauri-apps/api/core';
import { ask } from '@tauri-apps/plugin-dialog';
import { Clock, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { HistoryRecord } from '../types';
import { formatSize } from '../utils/format';
import Button from './Button';
import LoadingSpinner from './LoadingSpinner';

interface HistoryPanelProps {
  onClose: () => void;
}

export default function HistoryPanel({ onClose }: HistoryPanelProps) {
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data: HistoryRecord[] = await invoke('get_history');
      setRecords(data.reverse());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao carregar histórico';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      await loadHistory();
    };
    load();
  }, [loadHistory]);

  const handleClear = async () => {
    const confirmed = await ask('Tem certeza que deseja limpar todo o histórico?', {
      title: 'Limpar histórico',
      kind: 'warning',
    });
    if (!confirmed) return;
    try {
      setError(null);
      await invoke('clear_history');
      setRecords([]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao limpar histórico';
      setError(message);
    }
  };

  const totalSaved = records.reduce((sum, r) => sum + (r.original_size - r.compressed_size), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
          <Clock className="w-5 h-5 text-violet-600" />
          Histórico
        </h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          icon={<X className="w-5 h-5" />}
          aria-label="Fechar"
        >
          Fechar
        </Button>
      </div>

      {error && (
        <p
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-3"
        >
          {error}
        </p>
      )}

      {records.length > 0 && (
        <div className="bg-violet-50 rounded-lg p-3 text-sm text-violet-700">
          Total economizado: <span className="font-bold">{formatSize(totalSaved)}</span> em{' '}
          {records.length} compressão(ões)
        </div>
      )}

      {loading ? (
        <LoadingSpinner size="lg" className="mx-auto my-12" />
      ) : records.length === 0 ? (
        <p className="text-gray-400 text-center py-8">Nenhum registro encontrado.</p>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {records.map((r) => (
            <div
              key={r.input_path}
              className="bg-gray-50 rounded-lg p-3 border border-gray-100 text-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-gray-600 truncate max-w-[200px]">
                  {r.input_path.split(/[/\\]/).pop()}
                </span>
                <span
                  className={`font-semibold ${r.reduction_percent > 0 ? 'text-emerald-600' : 'text-amber-600'}`}
                >
                  {r.reduction_percent > 0 ? `-${r.reduction_percent.toFixed(0)}%` : 'Mantido'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-gray-400 mt-1">
                <span>
                  {formatSize(r.original_size)} → {formatSize(r.compressed_size)}
                </span>
                <span>{new Date(r.timestamp).toLocaleDateString('pt-BR')}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {records.length > 0 && (
        <Button
          variant="ghost"
          size="md"
          icon={<Trash2 className="w-4 h-4" />}
          onClick={handleClear}
          className="w-full text-red-500 hover:text-red-700 border border-red-200 hover:bg-red-50"
        >
          Limpar histórico
        </Button>
      )}
    </div>
  );
}
