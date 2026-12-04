# Handoff T-RELEASE-01 — Expansão do CI/CD (build multi-plataforma + release)

## Fase
Lançamento/Release - CI/CD (FASE 4)

## Tarefa-ID
T-RELEASE-01

## Status
Em andamento

## Resumo
- Reescrito `.github/workflows/ci.yml` com 4 jobs:
  - `validate` (ubuntu-latest): mantido como estava (type check, testes vitest, build frontend via vite).
  - `build-windows` (windows-latest, needs: validate): checkout, setup bun + `bun install --frozen-lockfile`, `bun run vite build`, Rust stable, `cargo install cargo-tauri`, `cargo tauri build --bundles msi --release` (working-directory: src-tauri), upload do .msi como artifact `atomiz-windows-msi`.
  - `build-linux` (ubuntu-latest, needs: validate): checkout, setup bun + `bun install --frozen-lockfile`, `bun run vite build`, Rust stable, apt-get (`libwebkit2gtk-4.0-dev libssl-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev`), `cargo install cargo-tauri`, `cargo tauri build --bundles deb,appimage --release` (working-directory: src-tauri), upload dos artifacts `atomiz-linux-deb` e `atomiz-linux-appimage`.
  - `release` (ubuntu-latest, needs: [build-windows, build-linux], if: create tag v*): baixa os 3 artifacts via `actions/download-artifact@v4` e cria/atualiza a Release no GitHub com `softprops/action-gh-release@v1`, fazendo upload de `.msi`, `.deb` e `.AppImage`. Permissão `contents: write` apenas neste job.
- Top-level `permissions: contents: read`; `on.create.tags: [v*]` dispara o workflow na criação de tag `v*`.
- Nenhum arquivo de código fonte foi modificado (apenas o workflow de CI).

## Critérios de aceite
- [x] `.github/workflows/ci.yml` existe e é YAML válido (validado com PyYAML)
- [x] Job `build-windows` em `windows-latest` que gera .msi
- [x] Job `build-linux` em `ubuntu-latest` que gera .deb e .AppImage
- [x] Job `release` disparado por tag `v*` que publica artifacts em GitHub Releases
- [x] Nenhum código fonte modificado (apenas o workflow de CI)

## Próximo passo
Fazer commit do workflow e, para validar de fato, criar e pushar uma tag `v*` (ex: `v1.0.1`) para confirmar que a Release é gerada com os 3 instaladores.

## Riscos / observações
1. `tauri.conf.json` NÃO possui `bundle.windows.webviewInstallMode: embedBootstrapper` (a chave `windows.nsis.webviewInstallMode` está ausente; só há `installerIcon`). O plano informava que já existia, mas não conferei no arquivo. Não modifiquei `tauri.conf.json` por restrição de escopo (apenas o workflow). Se o bootstrapper WebView2 não for embebido, o instalador Windows pode exigir download do WebView2 em tempo de instalação.
2. Build do `.msi` via Tauri requer o WiX Toolset no runner Windows; o `windows-latest` do GitHub pode não tê-lo pré-instalado. Se `cargo tauri build --bundles msi` falhar por falta do WiX, considerar instalar WiX no job ou mudar para o target `nsis` (que produz .exe e não depende do WiX).
3. `cargo install cargo-tauri` requer acesso à internet no CI (disponível nos runners do GitHub).
4. O workflow ainda não foi executado em um push/tag real; validação pendente.
5. `softprops/action-gh-release@v1` usa `GITHUB_TOKEN` com `contents: write` (concedido apenas no job `release`).

## Arquivos
- Criado/modificado: `.github/workflows/ci.yml`
- Modificado: `.company/board.md` (linha de T-RELEASE-01)
- Criado: `.company/handoffs/T-RELEASE-01.md`
