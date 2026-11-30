# Contributing

Thanks for helping improve Morkbench. Keep changes focused, preserve the
local-first behavior, and document user-visible limitations.

## Development setup

Install Node.js 22, Rust stable, and the platform prerequisites required by
[Tauri 2](https://v2.tauri.app/start/prerequisites/). Then install frontend
dependencies and start the desktop app:

```sh
npm ci
npm run tauri dev
```

The training runner uses Python 3 and device-compatible PyTorch. Its other
Python dependencies are listed in
`src-tauri/resources/requirements-training.txt`; install them only in the
Python environment used for local training.

## Before opening a pull request

Run the same checks as CI:

```sh
npm ci
npm run build
cargo fmt --manifest-path src-tauri/Cargo.toml --all -- --check
cargo test --manifest-path src-tauri/Cargo.toml
python3 -m py_compile src-tauri/resources/train_lora.py
```

Include a concise description of the behavior change and the checks you ran.
For UI changes, describe the affected flow and include screenshots when useful.
Do not include credentials, model weights, datasets, or generated build output.

## Versioning and desktop releases

Keep the version synchronized in `package.json`, `src-tauri/Cargo.toml`, and
`src-tauri/tauri.conf.json`. Follow Semantic Versioning: increment the patch
for compatible fixes and the minor version for feature releases while the app
is pre-1.0. Create a version tag such as `v0.2.0` only after CI passes. The
tag-triggered workflow builds platform installers and opens a draft
pre-release. Review its seven platform artifacts and release notes, then run
the workflow manually with the reviewed tag to publish it.

Morkbench is a desktop app, so its private npm package is not published to the
npm registry. Release installers are distributed through GitHub Releases.

## Project invariants

- Keep document indexing local. Before sending retrieved excerpts to an
  external model endpoint, require clear user confirmation.
- Do not persist API keys or enable remote custom model code.
- Treat GitHub trainer repositories as untrusted: inspect a pinned revision,
  require explicit download consent, and never extract or run downloaded code
  automatically.
- Keep model-size choices clearly labeled as planning estimates. The selected
  base-model ID, not the planning selector, determines the actual parameter
  count.
- Surface unsupported platforms and incomplete hardware estimates instead of
  presenting them as confirmed compatibility.
