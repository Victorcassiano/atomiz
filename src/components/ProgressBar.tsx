import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

interface ProgressBarProps {
  percent: number;
  message: string;
}

export default function ProgressBar({ percent: initialPercent, message: initialMessage }: ProgressBarProps) {
  const [percent, setPercent] = useState(initialPercent);
  const [message, setMessage] = useState(initialMessage);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      setPercent(detail.percent);
      setMessage(detail.message);
    };
    window.addEventListener("progress-update", handler);
    return () => window.removeEventListener("progress-update", handler);
  }, []);

  return (
    <div className="text-center space-y-6 py-8">
      <Loader2 className="w-12 h-12 mx-auto text-violet-600 animate-spin" />
      <p className="text-gray-600 font-medium">{message}</p>
      <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-violet-600 to-indigo-600 rounded-full transition-all duration-300 ease-out"
          style={{ width: `${Math.min(percent, 100)}%` }}
        />
      </div>
      <p className="text-2xl font-bold text-gray-800">{Math.round(percent)}%</p>
    </div>
  );
}
