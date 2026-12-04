import { File, FileSpreadsheet, FileText, Image, Video } from 'lucide-react';
import type { FileInfo } from '../types';
import { formatSize } from '../utils/format';

interface FileCardProps {
  file: FileInfo;
  onRemove: () => void;
}

const categoryConfig = {
  pdf: { icon: FileText, color: 'text-red-500', bg: 'bg-red-50', label: 'Documento PDF' },
  image: { icon: Image, color: 'text-blue-500', bg: 'bg-blue-50', label: 'Imagem' },
  office: {
    icon: FileSpreadsheet,
    color: 'text-green-500',
    bg: 'bg-green-50',
    label: 'Documento Office',
  },
  text: { icon: File, color: 'text-gray-500', bg: 'bg-gray-50', label: 'Texto' },
  video: { icon: Video, color: 'text-purple-500', bg: 'bg-purple-50', label: 'Vídeo' },
  unknown: { icon: File, color: 'text-gray-400', bg: 'bg-gray-50', label: 'Desconhecido' },
};

export default function FileCard({ file, onRemove }: FileCardProps) {
  const config = categoryConfig[file.category];
  const Icon = config.icon;

  return (
    <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl border border-gray-200">
      <div className={`p-3 rounded-lg ${config.bg}`}>
        <Icon className={`w-8 h-8 ${config.color}`} aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-gray-800 truncate" title={file.name}>
          {file.name}
        </p>
        <p className="text-sm text-gray-500">
          {config.label} &middot; {formatSize(file.size)}
        </p>
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        className="text-gray-400 hover:text-red-500 transition-colors p-1"
        aria-label="Remover arquivo"
      >
        <svg
          className="w-5 h-5"
          aria-hidden="true"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>
    </div>
  );
}
