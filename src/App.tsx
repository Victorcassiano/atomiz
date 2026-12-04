import { Clock } from 'lucide-react';
import icon from './assets/icon.png';
import Button from './components/Button';
import CompressButton from './components/CompressButton';
import CompressionSelector from './components/CompressionSelector';
import DropZone from './components/DropZone';
import FileCard from './components/FileCard';
import HistoryPanel from './components/HistoryPanel';
import ProgressBar from './components/ProgressBar';
import ResultCard from './components/ResultCard';
import { useCompressor } from './hooks/useCompressor';

function App() {
  const {
    state,
    setState,
    compressionLevel,
    setCompressionLevel,
    customParams,
    setCustomParams,
    showHistory,
    setShowHistory,
    handleFilesSelected,
    handleRemoveFile,
    handleFileStart,
    handleFileDone,
    handleBatchComplete,
    handleRetryFailed,
    hasVideo,
  } = useCompressor();

  return (
    <div className="min-h-screen overflow-x-hidden bg-gradient-to-br from-gray-50 to-gray-100 flex flex-col items-center justify-center p-8">
      <div className="w-full max-w-xl">
        <header className="flex flex-col items-center justify-center text-center mb-8">
          <img
            src={icon}
            alt="Atomiz - Compressor de arquivos"
            className="mx-auto h-28 object-contain"
          />
          <h1 className="text-xl font-bold">Atomiz</h1>
        </header>

        <main className="bg-white rounded-2xl shadow-lg border border-gray-200 p-8">
          {showHistory ? (
            <HistoryPanel onClose={() => setShowHistory(false)} />
          ) : (
            <>
              {state.step === 'idle' && <DropZone onFilesSelected={handleFilesSelected} />}

              {state.step === 'selected' && (
                <div className="space-y-6">
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {state.files.map((f) => (
                      <FileCard key={f.id} file={f.info} onRemove={() => handleRemoveFile(f.id)} />
                    ))}
                  </div>
                  <CompressionSelector
                    value={compressionLevel}
                    onChange={setCompressionLevel}
                    customParams={customParams}
                    onCustomChange={setCustomParams}
                    category={hasVideo ? 'video' : undefined}
                  />
                  <CompressButton
                    files={state.files}
                    level={compressionLevel}
                    customParams={compressionLevel === 'custom' ? customParams : undefined}
                    onFileStart={handleFileStart}
                    onFileDone={handleFileDone}
                    onBatchComplete={handleBatchComplete}
                    onError={(message) => setState({ step: 'error', message })}
                  />
                </div>
              )}

              {state.step === 'compressing' && (
                <ProgressBar files={state.files} currentFileIndex={state.currentFileIndex} />
              )}

              {!showHistory && (
                <div className="mt-6 text-center">
                  <Button
                    variant="secondary"
                    size="md"
                    icon={<Clock className="w-4 h-4" />}
                    onClick={() => setShowHistory(true)}
                    className="mx-auto"
                  >
                    Histórico
                  </Button>
                </div>
              )}

              {state.step === 'done' && (
                <ResultCard
                  files={state.files}
                  onReset={() => setState({ step: 'idle' })}
                  onRetryFailed={handleRetryFailed}
                />
              )}

              {state.step === 'error' && (
                <div role="alert" className="text-center space-y-4">
                  <div className="text-red-500 text-lg">{state.message}</div>
                  <Button variant="primary" onClick={() => setState({ step: 'idle' })}>
                    Tentar novamente
                  </Button>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
