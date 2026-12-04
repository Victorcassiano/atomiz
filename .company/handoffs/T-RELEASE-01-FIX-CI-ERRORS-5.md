# Handoff - T-RELEASE-01-FIX-CI-ERRORS-5

**Fase:** 4 (Lançamento/Release - CI/CD)
**Responsavel:** DevOps Engineer
**Data:** 2026-12-04

## Resumo
Removido o pacote inexistente `libgobject-2.0-dev` do job `build-linux` no CI. O GObject faz parte do GLib, e o pacote `libglib2.0-dev` (ja presente na lista) cobre essa funcionalidade.

## FEITO
- Removida a linha `libgobject-2.0-dev` da lista de pacotes `apt-get install` no passo "Install Linux system dependencies" do job `build-linux`.
- Removidos os comentários de NOTA que referenciavam `libgobject-2.0-dev` (já obsoletos sem o pacote).
- Mantido `libglib2.0-dev` na lista.
- Mantida a linha de fallback do WebKitGTK (`libwebkit2gtk-4.0-dev` || `libwebkit2gtk-4.1-dev`).
- Arquivo salvo em disco: `.github/workflows/ci.yml`.
- Criado `.company/board.md` com a tarefa marcada como FEITO.

## FALTA
- Nenhuma etapa restante para esta tarefa. A validacao final (lint/YAML e execucao do CI) cabe ao orquestrador/merge.

## ARQUIVOS
- Modificado: `D:\Codigos\atomiz\.github\workflows\ci.yml`
- Criado: `D:\Codigos\atomiz\.company\board.md`
- Criado: `D:\Codigos\atomiz\.company\handoffs\T-RELEASE-01-FIX-CI-ERRORS-5.md`

## PROXIMO PASSO
- Fazer commit e abrir PR para que o CI rode e valide que `build-linux` passa sem `libgobject-2.0-dev`. Nao publicar release nem criar tag sem confirmacao explicita do orquestrador.

## RISCOS
- Nenhum risco identificado. Apenas remocao de pacote inexistente; `libglib2.0-dev` permanece cobrindo a funcionalidade do GObject.
