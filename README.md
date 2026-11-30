# Morkbench

Morkbench is a local-first desktop workspace for learning about language-model
training, adapting existing models, and asking questions about private
documents. It is built with Tauri 2, React, TypeScript, and Rust, with a bundled
Python runner for local LoRA fine-tuning.

> **Early access:** Morkbench is a work in progress. The selected model size is
> a planning target, not a promise that your computer can train that model.
> Review the limitations below before using it with private data or a large
> model.

## Features

- **Model-size planning:** Presets and custom values from 0.1B to 100B
  parameters. The selected Hugging Face model ID determines the actual model
  and parameter count; the planning selector does not download or change it.
- **Hardware scan:** Reads CPU, system memory, and best-effort GPU information
  using platform tools. VRAM and accelerator compatibility may be unknown.
  Recommendations are informational and not training guarantees.
- **Local LoRA fine-tuning:** Select a Hugging Face causal-language-model ID and
  a JSONL dataset, review the model-download confirmation, then start or stop
  the local job. The runner uses safetensors and disables remote custom model
  code. Training output is saved in Morkbench app data.
- **Local document Q&A (RAG):** Index `.txt` and `.md` files locally, retrieve
  matching passages, and ask questions with citations. Retrieval is lexical,
  not embedding-based.
- **Answer generation:** Use Ollama on loopback or configure an
  OpenAI-compatible HTTPS endpoint. Morkbench asks before sending the question
  and retrieved passages to a remote provider. API keys are held in UI memory
  and are not saved.
- **Trainer catalog:** Review pinned GitHub trainer metadata and download an
  explicitly approved ZIP. Morkbench never extracts or executes downloaded
  repository code. MiniMind is included as a public trainer example.
- **Interface languages:** Turkish, English, Simplified Chinese, Traditional
  Chinese, Japanese, Korean, Spanish, German, French, and Brazilian
  Portuguese. Translations are maintained in the app; entries not yet
  translated fall back to English.

## Current limitations

- Selecting 100B does not make the LoRA runner train a 100B model. Fine-tuning
  uses the selected base-model ID, and the selected size is only a plan label.
- From-scratch pretraining and provider-hosted fine-tuning are not implemented.
- RAG currently supports `.txt` and `.md` files only (25 MiB per file, 100 MiB
  total index). The local index is plaintext and retrieval is lexical.
- PDF/DOCX extraction, embeddings, vector search, and semantic retrieval are
  not implemented.
- GitHub trainers can be reviewed and downloaded, but are not installed or
  run by the app.
- The hardware scan and actual GPU training have not been validated on every
  supported platform.

## Fine-tuning setup

Install Python 3 and a PyTorch build compatible with the computer's operating
system and accelerator using the [official PyTorch instructions](https://pytorch.org/get-started/locally/).
Then install the remaining training dependencies:

```sh
python -m pip install -r src-tauri/resources/requirements-training.txt
```

The selected Hugging Face model must be a supported causal language model with
safetensors weights and attention projection layers suitable for LoRA. Public
model weights may be downloaded on first run; the selected dataset stays local.
The runner currently uses one epoch and a fixed, conservative batch/sequence
configuration. Datasets are limited to 100 MiB and 100,000 examples.

Each JSONL line must contain either a text example:

```json
{"text":"The example training text goes here."}
```

or chat messages:

```json
{"messages":[{"role":"user","content":"Question"},{"role":"assistant","content":"Answer"}]}
```

For local RAG, install Ollama separately and download the default model:

```sh
ollama pull qwen2.5:3b
```

Morkbench connects to Ollama's loopback API.

## Development

Install Node.js 22, Rust stable, Python 3, and the platform prerequisites in
the [Tauri documentation](https://v2.tauri.app/start/prerequisites/). Then run:

```sh
npm ci
npm run tauri dev
```

Verify changes with:

```sh
npm run build
cargo fmt --manifest-path src-tauri/Cargo.toml --all -- --check
cargo test --manifest-path src-tauri/Cargo.toml
python3 -m py_compile src-tauri/resources/train_lora.py
```

## Desktop packages and versions

Morkbench is a desktop application, not a reusable npm library; the npm package
is intentionally private and is not published to the npm registry. Versioned
Git tags trigger the GitHub Actions release workflow, which builds Windows,
macOS (Apple silicon and Intel), and Linux Debian packages and uploads them to
a **draft pre-release** for review before publication. Linux currently
publishes `.deb` only; AppImage/RPM packaging is not included in this release
workflow.

The app version is kept in sync across `package.json`, `src-tauri/Cargo.toml`,
and `src-tauri/tauri.conf.json`. Morkbench uses Semantic Versioning; while the
app is pre-1.0, new feature releases increment the minor version (for example,
`0.1.0` to `0.2.0`). See [HISTORY.md](HISTORY.md) for milestones and
[CONTRIBUTING.md](CONTRIBUTING.md) for release guidance.

## Project documentation

- [Contributing](CONTRIBUTING.md)
- [Security policy](SECURITY.md)
- [Project history](HISTORY.md)
- [Roadmap](ROADMAP.md)
- [AI skills and resources](docs/AI_SKILLS_AND_RESOURCES.md)

Linux development builds have been verified in this environment. Native
Windows/macOS builds, external model APIs, Ollama inference, and an actual GPU
training job still require platform-specific validation.
