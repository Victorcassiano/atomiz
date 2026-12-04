# Handoff - T-RELEASE-01-FIX-CI-ERRORS-2

## FASE
4 (Lançamento/Release - CI/CD)

## TAREFA-ID
T-RELEASE-01-FIX-CI-ERRORS-2

## OBJETIVO
Corrigir CI: remover winget WiX (Windows), usar NSIS em vez de MSI; verificar pacotes Linux apt-get

## ENTRADAS
- `.github/workflows/ci.yml`

## FEITO

### Job `build-windows`
- Removido o passo "Install WiX Toolset" que usava `winget install WiXToolset.WiX` (falhava com `No package found matching input criteria.` no runner do GitHub Actions).
- Mudado `cargo tauri build --bundles msi --release` → `cargo tauri build --bundles nsis --release` (produz instalador `.exe` NSIS, não requer WiX).
- Nome do job: `Build Windows Installer (.msi)` → `Build Windows Installer (.exe NSIS)`.
- Artifact de upload: `atomiz-windows-msi` / `bundle/msi/*.msi` → `atomiz-windows-nsis` / `bundle/nsis/*.exe`.
- Motivo: `tauri.conf.json` já configura `bundle.windows.nsis` (installerIcon), então NSIS está disponível sem WiX.

### Job `build-linux`
- Verificado os nomes dos pacotes apt-get. Lista mantida (todos válidos no Ubuntu):
  1. `libglib2.0-dev`
  2. `libgobject-2.0-dev` (correto; o erro reportado mencionava `libglibobject-2.0-dev`, nome inexistente — este já estava certo)
  3. `libgio-2.0-dev`
  4. `libssl-dev`
  5. `libgtk-3-dev`
  6. `libayatana-appindicator3-dev`
  7. `librsvg2-dev`
  8. `libwebkit2gtk-4.0-dev` com fallback `|| sudo apt-get install -y libwebkit2gtk-4.1-dev`
- Nenhum pacote com nome incorreto encontrado. Nenhuma alteração necessária nesta lista.

### Job `release` (consequente da mudança Windows)
- Download do artifact Windows: `atomiz-windows-msi` → `atomiz-windows-nsis` (caminho `dist-release/windows` mantido).
- Glob de arquivos do release: `dist-release/windows/*.msi` → `dist-release/windows/*.exe`.

### YAML
- Validado (estrutura de indentação consistente; edição cirúrgica preservando o restante do arquivo).

## FALTA
- Commitar as alterações
- Abrir PR para revisão e merge (o orquestrador deve revisar antes de qualquer push ou release)
- (Opcional) Testar o CI em um runner real se houver acesso

## ARQUIVOS
- Modificado: `D:\Codigos\atomiz\.github\workflows\ci.yml`
- Modificado: `D:\Codigos\atomiz\.company\board.md`
- Criado: `D:\Codigos\atomiz\.company\handoffs\T-RELEASE-01-FIX-CI-ERRORS-2.md` (este arquivo)

## PROXIMO PASSO
Commitar as alterações e abrir PR para revisão. O orquestrador deve revisar antes de qualquer push, tag ou release.

## RISCOS
- Não foi possível testar no runner do GitHub Actions (sem acesso ao repositório remoto).
- O pacote `libwebkit2gtk-4.0-dev` pode não existir no Ubuntu 24.04; o fallback para `libwebkit2gtk-4.1-dev` é uma suposição baseada em versões comuns do Ubuntu. Se nenhum dos dois existir, o job `build-linux` falhará no passo de dependências.
- O crate `tauri-cli` deve ser compatível com a versão do Tauri usada no projeto `src-tauri`; se houver incompatibilidade de versão, pode ser necessário adicionar `--version X`.
- NSIS produz `.exe` (não `.msi`); consumidores que esperassem MSI precisam ser avisados.
