import { useCompressAction } from '../hooks/useCompressAction';
import type {
  BatchFileItem,
  BatchFileResult,
  CompressionLevel,
  CompressionResult,
  CustomParams,
} from '../types';
import Button from './Button';

interface CompressButtonProps {
  files: BatchFileItem[];
  level: CompressionLevel;
  customParams?: CustomParams;
  onFileStart: (index: number) => void;
  onFileDone: (index: number, result?: CompressionResult, error?: string) => void;
  onBatchComplete: (results: BatchFileResult[]) => void;
  onError: (message: string) => void;
}

export default function CompressButton({
  files,
  level,
  customParams,
  onFileStart,
  onFileDone,
  onBatchComplete,
  onError,
}: CompressButtonProps) {
  const { isLoading, compress } = useCompressAction();

  return (
    <Button
      variant="primary"
      size="lg"
      loading={isLoading}
      onClick={() =>
        compress(files, level, customParams, { onFileStart, onFileDone, onBatchComplete, onError })
      }
      className="w-full"
    >
      Comprimir {files.length > 1 ? `${files.length} arquivos` : 'arquivo'}
    </Button>
  );
}
