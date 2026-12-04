import { open } from '@tauri-apps/plugin-dialog';
import { Upload } from 'lucide-react';
import { useCallback, useState } from 'react';
import type { FileInfo } from '../types';
import { getSupportedFiles } from '../utils/files';

interface DropZoneProps {
  onFilesSelected: (files: FileInfo[]) => void;
}

const SUPPORTED_EXTENSIONS = [
  'pdf',
  'jpg',
  'jpeg',
  'png',
  'webp',
  'docx',
  'pptx',
  'xlsx',
  'txt',
  'csv',
  'mp4',
  'avi',
  'mkv',
  'mov',
  'webm',
  'flv',
  'wmv',
];

export default function DropZone({ onFilesSelected }: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = useCallback(
    async (paths: string[]) => {
      try {
        setError(null);
        const { supported, unsupportedCount } = await getSupportedFiles(paths);
        if (unsupportedCount > 0) {
          setError(`${unsupportedCount} arquivo(s) não suportado(s) ignorado(s).`);
        }
        if (supported.length === 0) {
          setError('Nenhum arquivo suportado encontrado.');
          return;
        }
        onFilesSelected(supported);
      } catch (err) {
        setError('Não foi possível ler os arquivos.');
        console.error(err);
      }
    },
    [onFilesSelected]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const files = Array.from(e.dataTransfer.files);
      const paths = files.map((f) => (f as unknown as { path: string }).path).filter(Boolean);
      if (paths.length > 0) {
        handleFiles(paths);
      } else {
        setError('Não foi possível obter os caminhos dos arquivos.');
      }
    },
    [handleFiles]
  );

  const handleOpen = async () => {
    const selected = await open({
      multiple: true,
      filters: [
        {
          name: 'Arquivos suportados',
          extensions: SUPPORTED_EXTENSIONS,
        },
      ],
    });
    if (Array.isArray(selected)) {
      handleFiles(selected);
    } else if (typeof selected === 'string') {
      handleFiles([selected]);
    }
  };

  return (
    <div>
      <button
        type="button"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={handleOpen}
        className={`
          w-full border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all duration-200
          ${
            isDragging
              ? 'border-violet-500 bg-violet-50'
              : 'border-gray-300 hover:border-violet-400 hover:bg-gray-50'
          }
        `}
        aria-label="Área de seleção de arquivos. Arraste arquivos aqui ou clique para selecionar."
      >
        <Upload
          className={`w-12 h-12 mx-auto mb-4 ${isDragging ? 'text-violet-500' : 'text-gray-400'}`}
          aria-hidden="true"
        />
        <p className="text-lg text-gray-600 font-medium">Arraste seus arquivos aqui</p>
        <p className="text-sm text-gray-400 mt-1">ou clique para selecionar (suporta múltiplos)</p>
        <div className="flex flex-wrap justify-center gap-2 mt-4" aria-hidden="true">
          {SUPPORTED_EXTENSIONS.map((ext) => (
            <span key={ext} className="text-xs bg-gray-100 text-gray-500 px-2 py-1 rounded">
              .{ext}
            </span>
          ))}
        </div>
      </button>
      {error && (
        <p className="text-red-500 text-sm mt-2 text-center" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
