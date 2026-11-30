# Roadmap

This roadmap describes possible priorities, not delivery commitments. The
project remains an early desktop prototype, and hardware-specific behavior
needs validation beyond Linux.

## Near term

- Complete and review translations for every screen in all ten supported UI
  languages; untranslated entries currently fall back to English.
- Publish reviewed, signed desktop packages once platform builds and signing
  configuration are in place.
- Run CI and desktop packaging on Windows and macOS, then document platform
  gaps and supported combinations.
- Improve hardware-fit estimates using measured memory and clearly stated
  training settings; do not infer that a model is trainable from parameter
  count alone.
- Exercise the local LoRA flow on supported CPU and GPU environments, and make
  training configuration and failure messages easier to understand.
- Add focused tests for dataset validation and trainer download safeguards.

## Later

- Evaluate optional semantic retrieval while keeping local indexing and clear
  consent for any external processing.
- Expand document-format support only with bounded parsing and explicit
  resource limits.
- Design a safe, reproducible from-scratch training workflow using reviewed
  upstream trainer versions rather than automatically running downloaded code.

## Out of scope for current behavior

- The size selector does not download or select a model by parameter count.
- GitHub trainer archives are not installed or executed by the app.
- A hardware scan is informational and is not a guarantee of training
  compatibility.
