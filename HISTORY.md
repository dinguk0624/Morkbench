# Project history

This file records notable project milestones; it is not a release log.

## Unreleased

- Added Turkish, English, Simplified/Traditional Chinese, Japanese, Korean,
  Spanish, German, French, and Brazilian Portuguese UI language choices.
- Added a branded SVG favicon and an early-access desktop release workflow.
- Connected local TXT/Markdown indexing and lexical retrieval with cited
  answers through Ollama or a user-configured OpenAI-compatible endpoint.
- Added a local LoRA fine-tuning runner for JSONL datasets, with explicit model
  download confirmation and start/stop controls.
- Added pinned GitHub trainer review and consent-based ZIP downloads; downloaded
  trainer code is not extracted or executed by Morkbench.
- Added CPU, memory, and best-effort cross-platform GPU discovery.
- Expanded model-size planning choices through 100B and added validated custom
  sizes. These choices do not change the actual model loaded for training.
- Added automated Linux build, formatting, syntax, and Rust test checks.

## 0.2.0 — early access

- First feature milestone after the initial desktop prototype. The tag-based
  release workflow creates a draft pre-release for cross-platform review.

## Initial prototype — 2026-11-30

- Created the Tauri 2, React, TypeScript, and Rust desktop application shell.
- Added the initial model-training, hardware, RAG, and trainer-catalog UI.

The initial prototype was committed as `01b09a1`.
