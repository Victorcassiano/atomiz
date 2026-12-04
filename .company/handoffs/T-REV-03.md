# Handoff — T-REV-03 (Revisão Geral do Backend Atomiz)

**Fase:** Revisão Geral  
**Tarefa:** Revisar completamente o backend do APP Atomiz (Rust + Tauri 2) após todas as correções (extensões de arquivo, prevent_bloat, FFmpeg via Git LFS, testes).  
**Restrição:** Não editar arquivos. Apenas ler e relatar.  
**Repositório:** D:\Codigos\atomiz  
**Data:** Fri Dec 04 2026

---

## 1. Funções de compressão em compressor.rs

Existentes (7 funções públicas/internas + helpers):

| Função | Linha | Escopo |
|--------|-------|--------|
| `resolve_params` | 28 | Helper: mapeia nível (fast/balanced/maximum/custom) → (quality, max_dim, deflate_level) |
| `prevent_bloat` | 50 | Helper: evita bloat; só copia input→output se extensão for igual |
| `compress_image` | 74 | Imagem (JPEG/PNG) via crate `image` |
| `extract_pdf_image` | 131 | Helper PDF: extrai imagem de stream XObject (DCTDecode/FlateDecode) |
| `resolve_color_space_name` | 223 | Helper PDF: resolve nome do espaço de cor |
| `compress_pdf` | 246 | PDF via `lopdf` (remove metadados, recomprime imagens, prune, compress) |
| `compress_office` | 423 | DOCX/PPTX/XLSX (ZIP interno, recomprime mídia) |
| `compress_video` | 528 | Vídeo via FFmpeg (libx264/libx265, CRF, áudio AAC) |
| `compress_generic` | 781 | Genérico/deflate (gzip) — serve categoria "text" e outros |
| `compress_batch` | 833 | Orquestrador batch (sequencial) |

**Nota:** Não existe função `compress_text` separada. Texto é tratado por `compress_generic` (categoria "text" no `compress_batch`, linha 925). O critério de aceite cita `compress_text` mas não há função com esse nome.

## 2. prevent_bloat — não copia input→output quando extensões diferem ✅ CONFIRMADO

Linha 50-70 (`compressor.rs`):
- Calcula `same_format` comparando extensões de input e output (`eq_ignore_ascii_case`).
- Só executa `fs::copy(input, output)` quando `same_format == true`.
- Quando extensões diferem (ex. WebP→.jpg, BMP→.jpg, AVI→.mp4, .txt→.gz), **não copia** e mantém o output já codificado, retornando `compressed_size`.
- Testes cobrem ambos os caminhos (linhas 1070 e 1088).

## 3. compress_image — .jpg para não-PNG, .png para PNG ✅ CONFIRMADO

Linha 74-119:
- A decisão de formato usa a extensão do `output` (linha 86: `is_png = ...eq_ignore_ascii_case("png")`).
- Se `is_png` → `PngEncoder` (RGBA8). Caso contrário → `JpegEncoder` (RGB8), ou seja, .jpg.
- Saída gravada em temp (`.tmp`) e renomeada para `output`.
- Teste E2E `compress_image_webp_to_jpg_extension_matches_encoded_format` (linha 1113) confirma WebP→.jpg com marcador SOI JPEG (0xFF 0xD8).
- A extensão de saída é definida pelo chamador (`compress_batch` recebe `output_path` já com extensão).

## 4. compress_video — saída .mp4 ✅ CONFIRMADO

Linha 528-777:
- Força muxer MP4 com `-f mp4` (linha 691).
- Temp path termina em `.tmp.mp4` para o FFmpeg reconhecer o formato (linha 693).
- Renomeia temp → `output` (linha 771).
- FFmpeg buscado em `resources/ffmpeg/ffmpeg.exe` (Windows) ou `ffmpeg` (Unix), via `resource_dir` (produção) ou `CARGO_MANIFEST_DIR/resources/ffmpeg` (dev).

## 5. FFmpeg via Git LFS ❌ FALTA PARCIAL

- `.gitattributes` **CRIADO** (linha 1): `src-tauri/resources/ffmpeg/* filter=lfs diff=lfs merge=lfs -text` ✅
- Binários existem fisicamente: `ffmpeg.exe` (164 MB) e `ffmpeg` (172 MB) ✅
- `tauri.conf.json` `bundle.resources` lista ambos ✅ (ver item 6)
- **MAS:** os binários **NÃO estão rastreados** via Git LFS nem via git comum:
  - `git lfs ls-files` → vazio
  - `git ls-files src-tauri/resources/` → vazio
  - `git status` → `?? src-tauri/resources/ffmpeg/` (untracked)
- Conclusão: o `.gitattributes` está criado, mas os binários ffmpeg nunca foram adicionados ao LFS (`git lfs track` + `git add`). Critério 5 incompleto.

## 6. tauri.conf.json bundle.resources ✅ CONFIRMADO

Linhas 39-42 (`tauri.conf.json`):
```json
"resources": [
  "resources/ffmpeg/ffmpeg.exe",
  "resources/ffmpeg/ffmpeg"
],
```

## 7. Testes em compressor.rs — 5 testes (critério diz 6; itens listados somam 5) ⚠️ DIVERGÊNCIA

Existem **5** `#[test]`, não 6:

1. `resolve_params_retorna_valores_por_nivel` (linha 1034)
2. `resolve_params_custom_aplica_limites_e_fallback` (linha 1043)
3. `prevent_bloat_copia_entrada_quando_comprimido_maior_ou_igual` (linha 1070)
4. `prevent_bloat_retorna_tamanho_comprimido_quando_menor_que_original` (linha 1088)
5. `compress_image_webp_to_jpg_extension_matches_encoded_format` — E2E webp→jpg (linha 1113)

Cobertura: resolve_params ×2, prevent_bloat ×2, + E2E webp_to_jpg = 5 testes. O critério de aceite afirma "6 testes" mas os itens enumerados somam 5 (2+2+1). Conteúdo dos testes está correto; a contagem "6" no critério está incorreta.

## 8. history.rs — 3 testes ✅ CONFIRMADO

1. `test_save_and_get_history` (linha 113)
2. `test_clear_history` (linha 140)
3. `test_history_persistence_and_limit_200` (linha 164) — salva 205, mantém 200 (split_off)

## 9. image_reader.rs — 2 testes ✅ CONFIRMADO

1. `thumbnail_args_sao_sensiveis_a_caso` — case_sensitive (linha 39)
2. `read_image_as_thumbnail_funciona_png_e_jpeg` — PNG e JPEG (linha 70)

## 10. .unwrap() em Mutex::lock() que poderia panic ⚠️ RISCO

Sim, em **código de produção** (`lib.rs`):

- `lib.rs:43` — `state.0.lock().unwrap()` em `get_pending_files`
- `lib.rs:82` — `state.0.lock().unwrap()` em `setup`

Em teste (aceitável, mas ainda `unwrap`):
- `history.rs:101` — `HISTORY_TEST_MUTEX.lock().unwrap()`

`compressor.rs` e `image_reader.rs` não usam `Mutex::lock`.

Recomendação: substituir por `lock().map_err(...)` ou `lock().unwrap_or_else(...)` para evitar panic em produção se o mutex for envenenado.

## 11. compress_batch processa sequencialmente ✅ CONFIRMADO

Linha 846-997 (`compressor.rs`):
- Loop `for (i, file) in files.iter().enumerate()`.
- Cada arquivo é processado via `tokio::task::spawn_blocking(...).await` — **await dentro do loop**, aguardando a conclusão antes do próximo.
- Não há `join_all`, `futures::join!` ou paralelismo entre arquivos.
- Emite `batch-progress` (file_start / file_done / file_error) e `batch_done` ao final.

---

## Resumo de aceitação

| # | Critério | Status |
|---|----------|--------|
| 1 | Listar funções de compressão | ✅ |
| 2 | prevent_bloat não copia quando extensões diferem | ✅ |
| 3 | compress_image: .jpg não-PNG, .png PNG | ✅ |
| 4 | compress_video: saída .mp4 | ✅ |
| 5 | FFmpeg via Git LFS (.gitattributes + binários rastreados) | ⚠️ .gitattributes sim; binários NÃO rastreados (untracked) |
| 6 | tauri.conf.json bundle.resources ffmpeg | ✅ |
| 7 | compressor.rs 6 testes | ⚠️ 5 testes (critério diz 6; itens somam 5) |
| 8 | history.rs 3 testes | ✅ |
| 9 | image_reader.rs 2 testes | ✅ |
| 10 | .unwrap() em Mutex::lock() | ⚠️ 2 em produção (lib.rs:43, lib.rs:82) |
| 11 | compress_batch sequencial | ✅ |

**Veredito geral:** Backend sólido, correções de extensão e prevent_bloat implementadas e testadas. Dois itens exigem atenção: (a) binários FFmpeg não estão versionados via Git LFS, (b) dois `.unwrap()` em `Mutex::lock()` em `lib.rs` podem panic em produção.
