import { CheckCircle, Circle, Loader2, XCircle } from 'lucide-react';

interface FileStatusIconProps {
  status: 'pending' | 'compressing' | 'done' | 'error';
  className?: string;
}

export default function FileStatusIcon({ status, className = '' }: FileStatusIconProps) {
  const base = `w-4 h-4 shrink-0 ${className}`;

  switch (status) {
    case 'done':
      return <CheckCircle className={`${base} text-emerald-500`} aria-hidden="true" />;
    case 'error':
      return <XCircle className={`${base} text-red-500`} aria-hidden="true" />;
    case 'compressing':
      return <Loader2 className={`${base} text-violet-500 animate-spin`} aria-hidden="true" />;
    default:
      return <Circle className={`${base} text-gray-300`} aria-hidden="true" />;
  }
}
