import { invoke } from '@tauri-apps/api/core';
import { useEffect, useRef, useState } from 'react';
import type { BatchFileItem } from '../types';
import { formatTime } from '../utils/format';
import Button from './Button';
import FileStatusIcon from './FileStatusIcon';
import LoadingSpinner from './LoadingSpinner';

interface ProgressBarProps {
  files: BatchFileItem[];
  currentFileIndex: number;
}

export default function ProgressBar({ files, currentFileIndex }: ProgressBarProps) {
  const [percent, setPercent] = useState(0);
  const [message, setMessage] = useState('Iniciando...');
  const [elapsed, setElapsed] = useState(0);
  const [eta, setEta] = useState<number | null>(null);
  const startTime = useRef<number>(0);
  const samplePoints = useRef<{ time: number; percent: number }[]>([]);

  const total = files.length;
  const current = files[currentFileIndex];

  useEffect(() => {
    if (startTime.current === 0) startTime.current = Date.now();
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const now = Date.now();
      setPercent(detail.percent);
      setMessage(detail.message);
      // Amostrar pontos para cálculo de ETA estável
      samplePoints.current.push({ time: now, percent: detail.percent });
      // Manter apenas últimos 20 pontos
      if (samplePoints.current.length > 20) samplePoints.current = samplePoints.current.slice(-20);
    };
    window.addEventListener('progress-update', handler);
    return () => window.removeEventListener('progress-update', handler);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setElapsed((now - startTime.current) / 1000);
      // Calcular ETA com base na tendência dos últimos pontos
      const pts = samplePoints.current;
      if (pts.length >= 2 && percent < 100) {
        const first = pts[0];
        const last = pts[pts.length - 1];
        const timeDiff = (last.time - first.time) / 1000;
        const percentDiff = last.percent - first.percent;
        if (timeDiff > 0.5 && percentDiff > 0) {
          const speed = percentDiff / timeDiff; // % por segundo
          setEta((100 - percent) / speed);
        } else {
          setEta(null);
        }
      } else {
        setEta(null);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [percent]);

  return (
    <div className="text-center space-y-6 py-8">
      <LoadingSpinner size="lg" className="mx-auto" />

      <p className="text-gray-600 font-medium">
        Processando arquivo {currentFileIndex + 1} de {total}
      </p>

      {current && (
        <>
          <p className="text-sm text-gray-500 truncate" title={current.info.name}>
            {current.info.name}
          </p>
          <div
            role="progressbar"
            aria-valuenow={Math.round(percent)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progresso da compressão"
            className="w-full bg-gray-200 rounded-full h-3 overflow-hidden"
          >
            <div
              className="h-full bg-gradient-to-r from-violet-600 to-indigo-600 rounded-full transition-[width] duration-300 ease-out"
              style={{ width: `${Math.min(percent, 100)}%` }}
            />
          </div>
          <p className="text-2xl font-bold text-gray-800">{Math.round(percent)}%</p>
          <p className="text-sm text-gray-500">{message}</p>
        </>
      )}

      <div className="flex justify-center gap-6 text-sm text-gray-500">
        <span>Tempo: {formatTime(elapsed)}</span>
        {eta !== null && eta > 0 && <span>Restante: ~{formatTime(eta)}</span>}
      </div>

      <Button
        variant="danger"
        size="md"
        onClick={() => invoke('cancel_compression').catch(() => {})}
        className="mx-auto"
      >
        Cancelar
      </Button>

      {total > 1 && (
        <div className="text-left space-y-1 max-h-48 overflow-y-auto border-t border-gray-100 pt-4">
          {files.map((f) => (
            <div key={f.id} className="flex items-center gap-2 text-sm">
              <FileStatusIcon status={f.status} />
              <span
                className={`truncate ${f.status === 'error' ? 'text-red-500' : 'text-gray-600'}`}
              >
                {f.info.name}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
