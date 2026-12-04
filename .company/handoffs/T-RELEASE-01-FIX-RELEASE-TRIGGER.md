# Handoff - T-RELEASE-01-FIX-RELEASE-TRIGGER

**Fase:** 4 (Lançamento/Release - CI/CD)
**Tarefa-ID:** T-RELEASE-01-FIX-RELEASE-TRIGGER
**Responsável:** DevOps Engineer
**Data:** 2026-12-04

## O que foi feito

Modificado `D:\Codigos\atomiz/.github/workflows/ci.yml`:

1. **Trigger alterado**: `create: tags: [v*]` substituído por `push: tags: [v*]` (dentro do mesmo bloco `push`, ao lado de `branches: [main, dev]`). O `push` é mais confiável para disparar releases após push de tag.

2. **Permissões mantidas/garantidas**: o job `release` já possuía `permissions: contents: write`, mantido no arquivo. Isso permite criar releases e fazer upload de assets.

3. **Fallback para artifacts ausentes**: as 3 etapas de download (`download-artifact`) agora usam `continue-on-error: true`. Se um build falhou e não há artifact, o download falha silenciosamente e o job continua.

4. **Release roda mesmo se builds falharem**: `if: always()` no job `release`, substituindo o anterior `if: github.event_name == 'create'`. Assim o release é criado independentemente do resultado de `build-windows` e `build-linux`.

5. **tag_name explícito**: adicionado `tag_name: ${{ github.ref_name }}` no `softprops/action-gh-release` para garantir que a release seja vinculada à tag correta (ex: `v1.0.6`).

6. **Release step com continue-on-error**: a etapa final `Create GitHub Release and upload installers` também usa `continue-on-error: true`, de modo que mesmo sem assets para upload a release não trava o job.

7. **YAML validado**: sintaxe confirmada como válida com `python3 -c "import yaml; yaml.safe_load_all(...)"`.

## Critérios de aceite

| # | Critério | Status |
|---|----------|--------|
| 1 | Trigger usa `push: tags: [v*]` em vez de `create: tags: [v*]` | FEITO |
| 2 | Job `release` tem `permissions: contents: write` | FEITO (já existia, mantido) |
| 3 | Job `release` cria a release mesmo se builds falharam | FEITO (`if: always()` + `continue-on-error: true`) |
| 4 | YAML válido | FEITO |

## Arquivos modificados

- `D:\Codigos\atomiz\.github\workflows\ci.yml` (trigger, job release)
- `D:\Codigos\atomiz\.company\board.md` (linha de status da tarefa)
- `D:\Codigos\atomiz\.company\handoffs\T-RELEASE-01-FIX-RELEASE-TRIGGER.md` (este arquivo)

## Próximo passo

Aguardar confirmação do orquestrador para fazer push da tag v1.0.6 (ou criar release manualmente) e verificar se o job `release` dispara corretamente no GitHub Actions. Não publicar release nem criar tag sem autorização explícita.

## Riscos

- O `softprops/action-gh-release` com `files` usando globs (`*.exe`, `*.deb`, `*.AppImage`) pode não uploadar nada se os diretórios estiverem vazios, mas com `continue-on-error: true` o job não falha e a release é criada (possivelmente sem assets).
- Se `build-windows`/`build-linux` forem cancelados ou skipped, `if: always()` ainda executa o release, mas os artifacts não existirão — release ficará sem installers.
- Nenhuma alteração de código-fonte foi feita (respeitando a restrição).
