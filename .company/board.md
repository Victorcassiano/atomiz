# Board - TenLabs DevOps

## TAREFA T-RELEASE-01-FIX-CI-ERRORS (Fase 4 - Lançamento/Release)

**Status:** Em andamento  
**Objetivo:** Corrigir erros do CI: remover flag --release duplicada do `cargo tauri build` em ambos os jobs (Windows e Linux)  
**Responsável:** DevOps Engineer

### Itens

- [x] Job `build-windows`: `cargo install cargo-tauri` → `cargo install tauri-cli`
- [x] Job `build-linux`: `cargo install cargo-tauri` → `cargo install tauri-cli`
- [x] Job `build-linux`: `libwebkit2gtk-4.0-dev` com fallback para `libwebkit2gtk-4.1-dev`
- [x] Job `build-linux`: `libgobject-2.0-dev` mantido com comentário sobre Ubuntu 26.04
- [x] Job `build-windows`: remover passo "Install WiX Toolset" (winget falha); mudar `--bundles msi` → `--bundles nsis` (.exe)
- [x] Job `build-linux`: verificar nomes de pacotes apt-get (todos válidos; mantidos)
- [x] Job `build-windows`: `cargo tauri build --bundles nsis -- --release` → `cargo tauri build --bundles nsis` (removeu --release duplicado; tauri-cli já faz release por padrão em bundles)
- [x] Job `build-linux`: `cargo tauri build --bundles deb,appimage --release` → `cargo tauri build --bundles deb,appimage` (removeu --release duplicado)
- [x] Job `build-linux`: adicionar comentário sobre `libgobject-2.0-dev` no Ubuntu 26.04 ("resolute")
- [x] Validar YAML
- [ ] Abrir PR para revisão

### Notas

- Não foi possível testar no runner do GitHub Actions (sem acesso)
- Fallback do WebKitGTK tenta `libwebkit2gtk-4.0-dev` primeiro, depois `libwebkit2gtk-4.1-dev`
- `libgobject-2.0-dev` mantido; se falhar no Ubuntu 26.04, tentar `libgobject-2.0-0-dev`
