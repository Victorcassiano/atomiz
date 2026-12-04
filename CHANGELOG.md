# Changelog

Todas as mudanças notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e este projeto adota [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Unreleased]

### Adicionado

- Nenhuma funcionalidade ainda

### Alterado

- Nenhuma alteração ainda

### Corrigido

- Nenhuma correção ainda

### Removido

- Nenhuma remoção ainda

---

## [1.0.0] - 2026-12-03

### Adicionado

- Aplicativo de desktop Atomiz (compressor de arquivos inteligente)
- Frontend com React 19, Vite 6 e Tailwind CSS 4
- Backend com Tauri 2 e Rust
- Compressão de imagens (PNG, WebP → JPEG)
- Compressão de PDF
- Compressão de texto
- Compressão de documentos Office (ZIP interno)
- Compressão de vídeo via FFmpeg (binários em `src-tauri/resources/ffmpeg/`)
- Comunicação frontend ↔ backend via Tauri IPC (`invoke` + eventos)
- Histórico de compressões
- Scripts: `dev`, `build`, `build:release`, `preview`, `tauri`, `test`
- Testes frontend com Vitest e backend com `cargo test`
- CI (GitHub Actions): jobs `validate` (frontend) e `rust` (backend)

### Alterado

- Nenhuma alteração (lançamento inicial)

### Corrigido

- Nenhuma correção (lançamento inicial)

### Removido

- Nenhuma remoção (lançamento inicial)

---

### Tipos de mudança

- **Adicionado** — novas funcionalidades.
- **Alterado** — mudanças em funcionalidades existentes.
- **Corrigido** — correção de bugs.
- **Removido** — funcionalidades removidas.
