# Atomiz

Compressor de arquivos inteligente — aplicativo de desktop que comprime imagens, vídeos, PDFs, textos e documentos Office de forma local, rápida e privada.

Construído com **React 19**, **Vite 6**, **Tailwind CSS 4** (frontend) e **Tauri 2 + Rust** (backend), empacotado com **Bun**.

---

## 📥 Baixar e instalar (usuários finais)

Baixe o instalador para o seu sistema nas [Releases do GitHub](https://github.com/usuario/atomiz/releases).

> **Atenção:** substitua `usuario` pelo nome de usuário ou organização do seu repositório no GitHub antes de compartilhar esses links. Os arquivos de instalação (`.msi`, `.deb`, `.AppImage`) são publicados como anexos (assets) de cada release.

### Windows

Baixe o instalador **`.msi`** mais recente na [página de releases](https://github.com/usuario/atomiz/releases), execute-o e siga o assistente de instalação. O Atomiz será instalado no seu PC e ficará disponível no menu Iniciar.

### Linux

Escolha um dos pacotes abaixo na [página de releases](https://github.com/usuario/atomiz/releases):

- **`.deb`** — Debian, Ubuntu e derivados:
  ```bash
  sudo dpkg -i atomiz_1.0.0_amd64.deb
  sudo apt-get install -f   # corrige dependências, se necessário
  ```

- **`.AppImage`** — funciona em qualquer distro Linux:
  ```bash
  chmod +x Atomiz-1.0.0.AppImage
  ./Atomiz-1.0.0.AppImage
  ```

> Os nomes exatos dos arquivos podem variar conforme a versão. Confira o nome do arquivo na página de releases antes de executar os comandos.

---

## 📋 Pré-requisitos

Antes de começar, certifique-se de ter instalado:

- [Bun](https://bun.sh/) (gerenciador de pacotes e runtime)
- [Rust](https://www.rust-lang.org/) (toolchain estável, para o backend Tauri)
- [FFmpeg](https://ffmpeg.org/) — obrigatório apenas para compressão de **vídeo** (binários são carregados de `src-tauri/resources/ffmpeg/`)

---

## 🚀 Instalação

Clone o repositório e instale as dependências:

```bash
git clone https://github.com/usuario/atomiz.git
cd atomiz
bun install
```

---

## 🛠️ Desenvolvimento

Para rodar o app em modo de desenvolvimento (frontend Vite + backend Tauri):

```bash
bun run dev
```

O frontend será servido pelo Vite e a janela do desktop será aberta pelo Tauri.

---

## 📦 Build

### Build de produção (frontend apenas)

```bash
bun run build
```

Executa a verificação de tipos (`tsc --noEmit`) e gera o build estático com Vite.

### Build de release (instalador desktop)

```bash
bun run build:release
```

Gera o instalador para a plataforma atual. Por padrão, é gerado um pacote **MSI** (Windows) via Tauri.

---

## 🧪 Testes

### Frontend (Vitest)

```bash
bun run test
```

### Backend (Rust)

```bash
cargo test
```

Executado dentro de `src-tauri/`.

---

## 🎬 FFmpeg (suporte a vídeo)

A compressão de vídeo depende do FFmpeg. Os binários devem ficar em:

```
src-tauri/resources/ffmpeg/
```

Essa pasta está **gitignored** (não versionada no Git). Para versionar os binários, utilize [Git LFS](https://git-lfs.github.com/):

```bash
git lfs track "src-tauri/resources/ffmpeg/**"
git add .gitattributes
```

Sem o FFmpeg presente, as funcionalidades de vídeo estarão indisponíveis, mas imagens, PDFs, textos e documentos Office continuam funcionando normalmente.

---

## 📁 Estrutura do projeto

```text
atomiz/
├── src/                    # Frontend (React + Vite + Tailwind)
│   ├── components/         # Componentes de interface
│   ├── hooks/              # Hooks customizados
│   ├── utils/              # Utilitários
│   ├── assets/             # Estáticos e ícones
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   ├── types.ts
│   └── vite-env.d.ts
├── src-tauri/              # Backend (Rust + Tauri)
│   ├── src/
│   │   ├── lib.rs          # ponto de entrada e comandos Tauri
│   │   ├── main.rs         # janela da aplicação
│   │   ├── compressor.rs   # lógica de compressão
│   │   ├── file_info.rs    # metadados de arquivo
│   │   ├── history.rs      # histórico de compressões
│   │   └── image_reader.rs # leitura de imagens
│   └── resources/ffmpeg/   # binários do FFmpeg (gitignored)
├── public/
├── dist/                   # build do frontend (gerado)
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
├── vitest.config.ts
├── bun.lock
└── .gitignore
```

A comunicação entre frontend e backend ocorre via **Tauri IPC** (`invoke` para comandos e eventos para notificações).

---

## 🤝 Contribuição

1. Crie uma branch a partir de `main` ou `dev`:
   ```bash
   git checkout -b feature/minha-feature
   ```
2. Faça suas alterações e commit usando **commits convencionais**:
   ```bash
   git commit -m "feat: adiciona suporte a compressão de PDF"
   ```
   Tipos recomendados: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`.
3. Abra um Pull Request para `main` ou `dev`.
4. Certifique-se de que `bun run test` e `cargo test` estejam passando.

Branches mantidas: `main` (produção) e `dev` (desenvolvimento).

---

## 📄 Licença

Este projeto está sob a licença **MIT** (placeholder). Consulte o arquivo `LICENSE` para mais detalhes ou adicione-o ao repositório quando conveniente.

---

Desenvolvido com ⚡️ por Atomiz.
