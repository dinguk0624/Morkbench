# Security policy

Morkbench is an early-stage desktop application and has not undergone an
independent security audit. Avoid using it with data or credentials unless you
understand and accept the current limitations.

## Reporting a vulnerability

Please do not report security vulnerabilities in public issues or discussions.
Use GitHub's **Report a vulnerability** option on the repository's Security
tab to send a private report. If private vulnerability reporting is unavailable,
contact the repository maintainer privately through GitHub before disclosing
details publicly.

Include the affected commit or version, the impact, and concise reproduction
steps in the private report. Do not include real credentials, private
documents, model weights, or other sensitive data.

There are no published stable releases yet. Security fixes, when available,
will be made on the default branch.

## Current security behavior and limitations

- TXT and Markdown documents are indexed locally in the application data
  directory. The index is stored as plaintext.
- When using an external OpenAI-compatible endpoint, the app asks before
  sending the question and retrieved document passages. The API key is held in
  UI memory and is not saved by Morkbench.
- Ollama connections are restricted to loopback addresses.
- The bundled LoRA runner disables remote model code and requires safetensors.
- GitHub trainer archives are downloaded only after explicit consent, and
  Morkbench does not extract or execute them.
- Hardware scanning and training compatibility estimates are informational;
  they are not security or safety guarantees.

These safeguards do not replace operating-system protections, careful
credential handling, or review of any data sent to third-party services.
