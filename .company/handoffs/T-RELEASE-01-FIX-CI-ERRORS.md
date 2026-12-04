# Handoff - T-RELEASE-01-FIX-CI-ERRORS

## Resumo

Corrigidos os dois erros de CI/CD no arquivo `.github/workflows/ci.yml`:

1. **Job `build-windows`**: `cargo install cargo-tauri` → `cargo install tauri-cli`
2. **Job `build-linux`**: `cargo install cargo-tauri` → `cargo install tauri-cli`
3. **Job `build-linux`**: `libwebkit2gtk-4.0-dev` movido para linha própria com fallback `|| sudo apt-get install -y libwebkit2gtk-4.1-dev`
4. `libgobject-2.0-dev` já estava correto na lista (mantido)

## FEITO

- Editado `D:\Codigos\atomiz\.github\workflows\ci.yml` com todas as correções acima
- Criado `D:\Codigos\atomiz\.company\board.md` com status da tarefa
- Criado `D:\Codigos\atomiz\.company\handoffs\T-RELEASE-01-FIX-CI-ERRORS.md` (este arquivo)

## FALTA

- Validar que o YAML está sintaticamente correto (revisão visual feita)
- Commitar as alterações
- Abrir PR para revisão e merge
- (Opcional) Testar o CI em um runner real se houver acesso

## ARQUIVOS

- Modificado: `D:\Codigos\atomiz\.github\workflows\ci.yml`
- Criado: `D:\Codigos\atomiz\.company\board.md`
- Criado: `D:\Codigos\atomiz\.company\handoffs\T-RELEASE-01-FIX-CI-ERRORS.md`

## PROXIMO PASSO

Commitar as alterações e abrir PR para revisão. O orquestrador deve revisar antes de qualquer push ou release.

## RISCOS

- Não foi possível testar no runner do GitHub Actions (sem acesso ao repositório remoto)
- O pacote `libwebkit2gtk-4.0-dev` pode não existir no Ubuntu 24.04; o fallback para `libwebkit2gtk-4.1-dev` é uma suposição baseada em versões comuns do Ubuntu
- Se nenhum dos dois pacotes WebKitGTK existir no runner, o job `build-linux` falhará no passo de dependências
- O crate `tauri-cli` deve ser compatível com a versão do Tauri usada no projeto `src-tauri`; se houver incompatibilidade de versão, pode ser necessário adicionar `--version X`