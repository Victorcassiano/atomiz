# Board - TenLabs DevOps

## TAREFA T-RELEASE-01-FIX-CI-ERRORS (Fase 4 - Lançamento/Release)

**Status:** Em andamento  
**Objetivo:** Corrigir erros do CI: cargo-tauri → tauri-cli, pacotes apt-get Linux não encontrados  
**Responsável:** DevOps Engineer

### Itens

- [x] Job `build-windows`: `cargo install cargo-tauri` → `cargo install tauri-cli`
- [x] Job `build-linux`: `cargo install cargo-tauri` → `cargo install tauri-cli`
- [x] Job `build-linux`: `libwebkit2gtk-4.0-dev` com fallback para `libwebkit2gtk-4.1-dev`
- [x] Job `build-linux`: `libgobject-2.0-dev` já estava correto (mantido)
- [ ] Validar YAML e commitar
- [ ] Abrir PR para revisão

### Notas

- Não foi possível testar no runner do GitHub Actions (sem acesso)
- Fallback do WebKitGTK tenta `libwebkit2gtk-4.0-dev` primeiro, depois `libwebkit2gtk-4.1-dev`