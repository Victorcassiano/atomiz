# Handoff - T-RELEASE-01-FIX-DEPS

## FASE
4 (Lançamento/Release - CI/CD)

## TAREFA-ID
T-RELEASE-01-FIX-DEPS

## OBJETIVO
Adicionar dependências de sistema GLIB/GObject/GIO ao job build-linux do CI

## FEITO
- Adicionados os 3 pacotes faltantes no passo "Install Linux system dependencies" do job `build-linux` em `.github/workflows/ci.yml`:
  - `libglib2.0-dev`
  - `libgobject-2.0-dev`
  - `libgio-2.0-dev`
- Lista final de pacotes (ordem):
  1. libglib2.0-dev
  2. libgobject-2.0-dev
  3. libgio-2.0-dev
  4. libwebkit2gtk-4.0-dev
  5. libssl-dev
  6. libgtk-3-dev
  7. libayatana-appindicator3-dev
  8. librsvg2-dev
- Criado `.company/board.md` com registro da tarefa concluída
- Criado `.company/handoffs/T-RELEASE-01-FIX-DEPS.md`

## FALTA
- Nenhum passo restante dentro desta tarefa

## ARQUIVOS
- Modificado: `D:\Codigos\atomiz\.github\workflows\ci.yml` (linhas 104-111)
- Criado: `D:\Codigos\atomiz\.company\board.md`
- Criado: `D:\Codigos\atomiz\.company\handoffs\T-RELEASE-01-FIX-DEPS.md`

## PROXIMO PASSO
Nenhum - tarefa completa. Aguardar próxima instrução do orquestrador.

## RISCOS
- Nenhum risco identificado. Apenas pacotes de sistema adicionados, sem alteração de código de produto.
- YAML mantido válido (estrutura de lista com barra invertida preservada).
