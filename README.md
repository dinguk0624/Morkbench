# Morkbench

Morkbench is a cross-platform desktop workspace for learning how to train,
fine-tune, and use language models with RAG. The first release is a UI prototype:
it does not download repositories, read documents, call model APIs, or start
training jobs yet.

## Current prototype

- Turkish desktop UI scaffolded with Tauri 2, React, and TypeScript.
- Training plan flow for from-scratch training and fine-tuning.
- Example model-size choices: 1B, 2B, 2.5B, 3B, 4B, and 5B parameters.
- Local versus provider API selection with cost and data-flow caveats.
- RAG document picker prototype that keeps only selected filenames in UI state.
- GitHub trainer catalog featuring [MiniMind](https://github.com/jingyaogong/minimind).
- Local CPU/RAM and NVIDIA `nvidia-smi` hardware scan from the Rust desktop backend.
- Clear prototype notices where backend features are not connected.

## Development

```sh
npm install
npm run dev
```

For the Tauri desktop app, install the platform prerequisites from the
[Tauri documentation](https://v2.tauri.app/start/prerequisites/), then run:

```sh
npm run tauri dev
```

The interface is cross-platform, but native builds and training backends still
need to be implemented and verified on Windows, macOS, and Linux.

## Planned direction

- Detect local CPU, RAM, GPU, and available accelerator support before making
  hardware recommendations.
- Expand GPU detection to AMD, Intel, and Apple Silicon, and validate
  recommendations against the selected trainer and training method.
- Add local RAG ingestion and retrieval with source citations.
- Add local fine-tuning and small-model training runners.
- Connect provider APIs only where the provider explicitly supports the
  selected operation.
- Let users inspect and approve a pinned GitHub repository, revision, license,
  dependencies, and execution plan before any trainer is installed or run.
- Use Rust for desktop/system integration and Python or another suitable
  ecosystem for model-training backends.

Training requirements vary with architecture, precision, context length,
batch size, optimizer, dataset, and implementation. Parameter count alone is
not a reliable hardware estimate.
