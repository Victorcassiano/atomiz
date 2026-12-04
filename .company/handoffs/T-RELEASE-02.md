# Handoff — T-RELEASE-02

## Fase
4 (Lançamento/Release - documentação)

## Objetivo
Atualizar README e CHANGELOG do atomiz com informações de download e instalação dos instaladores Windows/Linux.

## FEITO
- `README.md`: adicionada seção "📥 Baixar e instalar (usuários finais)" após a apresentação e antes dos pré-requisitos de desenvolvimento, com:
  - Links para [Releases do GitHub](https://github.com/usuario/atomiz/releases)
  - Instruções para Windows (`.msi`)
  - Instruções para Linux (`.deb` com `dpkg` + `apt-get install -f`, e `.AppImage` com `chmod +x` + execução)
  - Aviso sobre substituição do placeholder `usuario` pelo org/usuário real do GitHub
  - Conteúdo existente (pré-requisitos, dev, build, testes, FFmpeg, estrutura, contribuição, licença) mantido intacto
- `CHANGELOG.md`: adicionada seção `[Unreleased]` no topo (para a próxima versão v1.0.1 / v1.1.0); entrada `[1.0.0] - 2026-12-03` mantida completa (Keep a Changelog + SemVer)
- `RELEASE_NOTES.md`: criado com notas amigáveis para usuários finais (o que é o Atomiz, o que ele faz, tabela de formatos, como usar, plataformas, privacidade, links de download)

## FALTA
- Nenhuma passo obrigatório restante para os critérios de aceite
- Opcional: configurar CI/CD para gerar e publicar os assets `.msi`, `.deb`, `.AppImage` nas GitHub Releases (atualmente o CI só valida frontend e builda/testa o backend; não publica releases)

## ARQUIVOS
- Criado: `RELEASE_NOTES.md`
- Criado: `.company/handoffs/T-RELEASE-02.md`
- Modificado: `README.md` (seção de downloads)
- Modificado: `CHANGELOG.md` (seção [Unreleased])
- Modificado: `.company/board.md` (linha T-RELEASE-02 marcada como concluida)

## PROXIMO PASSO
Revisar os arquivos alterados e, se estiver tudo certo, commitar as mudanças na branch apropriada (main ou dev). Se os instaladores ainda não existem nas Releases, publicar os assets ou ajustar os links antes de divulgar.

## RISCOS
- Os links apontam para `https://github.com/usuario/atomiz/releases` com placeholder `usuario`; deve ser substituído pelo nome real da organização/usuário antes de compartilhar.
- O CI atual (`.github/workflows/ci.yml`) não constrói bundles de instalador nem cria GitHub Releases, portanto os arquivos `.msi`, `.deb` e `.AppImage` podem não existir ainda nos assets. Isso é um gap de infraestrutura de release, não de documentação.
- Nenhum código fonte foi modificado (apenas documentação), conforme restrição.
