# Handoff — T-RELEASE-01-CORRECAO

**Fase:** 4 (Lançamento/Release - CI/CD)
**Agente:** DevOps Engineer
**Status:** Concluído

## FEITO
- `src-tauri/tauri.conf.json`: adicionado `"webviewInstallMode": { "type": "embedBootstrapper" }` dentro de `bundle.windows`, logo após `"nsis"`. O instalador Windows incluirá o bootstrapper do WebView2.
- `.github/workflows/ci.yml`: no job `build-windows`, adicionado passo "Install WiX Toolset" (winget) entre "Install cargo-tauri CLI" e "Build Tauri (Windows MSI)", antes de `cargo tauri build --bundles msi --release`.
- Nenhum código fonte de produto modificado (apenas config e workflow).

## FALTA
- Commit dos arquivos alterados (`src-tauri/tauri.conf.json`, `.github/workflows/ci.yml`).
- Push e criação de tag `v*` (apenas com confirmação explícita do orquestrador) para disparar o pipeline de release.

## ARQUIVOS
- `src-tauri/tauri.conf.json` (modificado)
- `.github/workflows/ci.yml` (modificado)
- `.company/board.md` (modificado - linha T-RELEASE-01 movida para concluído)
- `.company/handoffs/T-RELEASE-01-CORRECAO.md` (criado)

## PROXIMO PASSO
Fazer commit dos dois arquivos de config e aguardar confirmação explícita do orquestrador para push da tag v* que dispara o release no GitHub.

## RISCOS
- `winget install WiXToolset.WiX` pode falhar no `windows-latest` se o pacote não estiver disponível ou exigir interação; considerar fallback com chocolatey se houver falhas no CI.
- Nenhum código de produto foi alterado; risco de regressão funcional é nulo.
- Não há push/tag/release realizados — aguardando autorização do orquestrador (ação irreversível).
