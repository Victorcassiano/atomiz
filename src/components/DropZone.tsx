import { useCallback, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { Upload } from "lucide-react";
import type { FileInfo } from "../types";

interface DropZoneProps {
  onFileSelected: (file: FileInfo) => void;
}

const SUPPORTED_EXTENSIONS = [
  "pdf", "jpg", "jpeg", "png", "webp",
  "docx", "pptx", "xlsx", "txt", "csv",
];

export default function DropZone({ onFileSelected }: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = useCallback(async (path: string) => {
    try {
      const info: FileInfo = await invoke("get_file_info", { path });
      if (info.category === "unknown") {
        alert("Este tipo de arquivo ainda não é suportado.");
        return;
      }
      onFileSelected(info);
    } catch (err) {
      alert("Não foi possível ler este arquivo.");
      console.error(err);
    }
  }, [onFileSelected]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      const path = (file as unknown as { path: string }).path;
      if (path) handleFile(path);
    }
  }, [handleFile]);

  const handleOpen = async () => {
    const selected = await open({
      multiple: false,
      filters: [{
        name: "Arquivos suportados",
        extensions: SUPPORTED_EXTENSIONS,
      }],
    });
    if (selected && typeof selected === "string") {
      handleFile(selected);
    }
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`
        border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all duration-200
        ${isDragging
          ? "border-violet-500 bg-violet-50"
          : "border-gray-300 hover:border-violet-400 hover:bg-gray-50"
        }
      `}
      onClick={handleOpen}
    >
      <Upload className="w-12 h-12 mx-auto text-gray-400 mb-4" />
      <p className="text-lg text-gray-600 font-medium">
        Arraste seu arquivo aqui
      </p>
      <p className="text-sm text-gray-400 mt-1">ou clique para selecionar</p>
      <div className="flex flex-wrap justify-center gap-2 mt-4">
        {SUPPORTED_EXTENSIONS.map((ext) => (
          <span key={ext} className="text-xs bg-gray-100 text-gray-500 px-2 py-1 rounded">
            .{ext}
          </span>
        ))}
      </div>
    </div>
  );
}
