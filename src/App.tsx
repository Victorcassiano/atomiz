import { useState } from "react";
import type { AppState, CustomParams } from "./types";
import DropZone from "./components/DropZone";
import FileCard from "./components/FileCard";
import CompressionSelector from "./components/CompressionSelector";
import CompressButton from "./components/CompressButton";
import ProgressBar from "./components/ProgressBar";
import ResultCard from "./components/ResultCard";

const defaultCustomParams: CustomParams = {
  quality: 50,
  max_dim: 1920,
  deflate_level: 6,
};

function App() {
  const [state, setState] = useState<AppState>({ step: "idle" });
  const [compressionLevel, setCompressionLevel] = useState<string>("balanced");
  const [customParams, setCustomParams] = useState<CustomParams>(defaultCustomParams);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex flex-col items-center justify-center p-8">
      <div className="w-full max-w-xl">
        <header className="text-center mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent">
            Atomiz
          </h1>
          <p className="text-gray-500 mt-2">Compressor de Arquivos Inteligente</p>
        </header>

        <main className="bg-white rounded-2xl shadow-lg border border-gray-200 p-8">
          {state.step === "idle" && (
            <DropZone onFileSelected={(file) => setState({ step: "selected", file })} />
          )}

          {state.step === "selected" && (
            <div className="space-y-6">
              <FileCard file={state.file} onRemove={() => setState({ step: "idle" })} />
              <CompressionSelector
                value={compressionLevel}
                onChange={setCompressionLevel}
                customParams={customParams}
                onCustomChange={setCustomParams}
              />
              <CompressButton
                file={state.file}
                level={compressionLevel}
                customParams={compressionLevel === "custom" ? customParams : undefined}
                onProgress={() => setState({ step: "compressing", progress: 0, stage: "Iniciando..." })}
                onComplete={(result) => setState({ step: "done", result })}
                onError={(message) => setState({ step: "error", message })}
              />
            </div>
          )}

          {state.step === "compressing" && (
            <ProgressBar percent={state.progress} message={state.stage} />
          )}

          {state.step === "done" && (
            <ResultCard result={state.result} onReset={() => setState({ step: "idle" })} />
          )}

          {state.step === "error" && (
            <div className="text-center space-y-4">
              <div className="text-red-500 text-lg">{state.message}</div>
              <button
                onClick={() => setState({ step: "idle" })}
                className="px-6 py-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors"
              >
                Tentar novamente
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
