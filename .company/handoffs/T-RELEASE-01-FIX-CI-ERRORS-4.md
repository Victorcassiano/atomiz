# Handoff - T-RELEASE-01-FIX-CI-ERRORS-4

**Fase:** 4 (Lançamento/Release - CI/CD)  
**Tarefa-ID:** T-RELEASE-01-FIX-CI-ERRORS-4  
**Objetivo:** Corrigir CI: remover --release duplicado do cargo tauri build em ambos os jobs  
**Status:** Concluído (pendente apenas abertura de PR)

## Mudanças aplicadas (`.github/workflows/ci.yml`)

1. **Job `build-windows` (linha 66):**
   - Antes: `cargo tauri build --bundles nsis -- --release`
   - Depois: `cargo tauri build --bundles nsis`
   - Motivo: o tauri-cli já constrói em modo release por padrão quando fazendo bundles; passar `-- --release` causava duplicação (`error: the argument '--release' cannot be used multiple times`).

2. **Job `build-linux` (linha 118):**
   - Antes: `cargo tauri build --bundles deb,appimage --release`
   - Depois: `cargo tauri build --bundles deb,appimage`
   - Motivo: mesmo raciocínio do Windows; remover `--release` direto para evitar duplicação/ambiguidade com o tauri-cli.

## Critérios de aceite

- [x] Job `build-windows`: `cargo tauri build --bundles nsis` (sem --release)
- [x] Job `build-linux`: `cargo tauri build --bundles deb,appimage` (sem --release direto)
- [x] YAML válido (validado com `python -c "import yaml; yaml.safe_load(...)"`)

## Arquivos modificados

- `.github/workflows/ci.yml` (linhas 66 e 118)
- `.company/board.md` (itens atualizados e objetivo reescrito)

## Próximo passo

Abrir PR para revisão (item `[ ] Abrir PR para revisão` no board.md). Não houve push/tag/deploy — requer confirmação explícita do orquestrador.

## Riscos / notas

- Não foi possível testar no runner do GitHub Actions (sem acesso).
- Fallback do WebKitGTK no Linux mantido: tenta `libwebkit2gtk-4.0-dev` primeiro, depois `libwebkit2gtk-4.1-dev`.
- `libgobject-2.0-dev` mantido; se falhar no Ubuntu 26.04 ("resolute"), tentar `libgobject-2.0-0-dev`.
- O item anterior do board (marcado [x]) havia introduzido `-- --release` no Windows; esta tarefa reverte essa direção.
