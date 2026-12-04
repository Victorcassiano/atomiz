# Handoff - T-RELEASE-01-FIX-CI-ERRORS-3

**FASE:** 4 (Lançamento/Release - CI/CD)  
**TAREFA-ID:** T-RELEASE-01-FIX-CI-ERRORS-3  
**OBJETIVO:** Corrigir CI: nome do pacote libgobject no Linux (Ubuntu 26.04) e flag --release no cargo tauri build no Windows  
**STATUS:** Concluído (edições aplicadas, aguardando revisão/PR)

---

## FEITO

- Job `build-windows`: alterado `cargo tauri build --bundles nsis --release` → `cargo tauri build --bundles nsis -- --release` (linha 66 do ci.yml). O `-- --release` passa o `--release` como argumento ao cargo build interno do tauri-cli.
- Job `build-linux`: mantido `libgobject-2.0-dev` nos pacotes apt-get, adicionado comentário (linhas 110-111) informando que o nome do pacote pode diferir no Ubuntu 26.04 "resolute" e sugerindo `libgobject-2.0-0-dev` como alternativa se falhar.
- YAML validado visualmente (estrutura preservada, indentação consistente).
- `.company/board.md` atualizado com os novos itens concluídos.
- Handoff salvo em `.company/handoffs/T-RELEASE-01-FIX-CI-ERRORS-3.md`.

## FALTA

- Abrir PR para revisão das mudanças no `ci.yml`.
- (Opcional) Executar/pipeline no GitHub Actions para confirmar que ambos os jobs passam.

## ARQUIVOS

- Modificado: `D:\Codigos\atomiz\.github\workflows\ci.yml`
- Modificado: `D:\Codigos\atomiz\.company\board.md`
- Criado: `D:\Codigos\atomiz\.company\handoffs\T-RELEASE-01-FIX-CI-ERRORS-3.md`

## PROXIMO PASSO

Abrir um PR com as alterações do `.github/workflows/ci.yml` para revisão e, após aprovação, fazer merge na branch `main`/`dev`.

## RISCOS

- Não foi possível testar no runner do GitHub Actions (sem acesso ao repositório remoto). A correção `-- --release` é o padrão documentado do tauri-cli para passar flags ao cargo build interno.
- Se `libgobject-2.0-dev` continuar não sendo encontrado no Ubuntu 26.04, será necessário substituí-lo por `libgobject-2.0-0-dev` (ou outro nome válido) e remover/ajustar o comentário.
- Nenhuma alteração de código-fonte foi feita (apenas CI/CD).
