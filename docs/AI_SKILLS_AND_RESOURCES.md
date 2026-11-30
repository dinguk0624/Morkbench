# AI skills and resources

This index collects AI-agent skills and resources discussed for use by the
project maintainer. These links are references; they are not app dependencies,
and listing a repository does not install or activate its contents.

## Skills named by the maintainer

| Skill or project | Repository | Intended use |
|---|---|---|
| Caveman | [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman) | Concise answers and lower token usage. |
| Grill Me | [JuliusBrussee/skills](https://github.com/JuliusBrussee/skills) | Ask focused questions to resolve important choices. |
| Impeccable | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | UI critique, refinement, and accessibility. |
| Understand Anything | [Egonex-AI/Understand-Anything](https://github.com/Egonex-AI/Understand-Anything) | Explore codebases through a knowledge graph. |
| Matt Pocock skills | [mattpocock/skills](https://github.com/mattpocock/skills) | Engineering workflows including testing and debugging. |
| Archify | [tt-a1i/archify](https://github.com/tt-a1i/archify) | Diagrams and visual explainers. |
| REA | [morluto/rea](https://github.com/morluto/rea) | Authorized reverse-engineering analysis. |
| Graphify | [Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify) | Build and query a codebase knowledge graph. |
| Everything Claude Code | [affaan-m/ECC](https://github.com/affaan-m/ECC) | Optional agent harness; avoid enabling the whole suite by default. |
| claude-mem | [thedotmack/claude-mem](https://github.com/thedotmack/claude-mem) | Optional persistent memory integration. |
| Karpathy-inspired skills | [LearnPrompt/andrej-karpathy-skills](https://github.com/LearnPrompt/andrej-karpathy-skills) | Community collection inspired by public ideas; not an official project. |
| Ponytail | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | Small implementations without removing necessary safeguards or tests. |
| Unslop | [heydamir/unslop](https://github.com/heydamir/unslop) | Product-specific UI improvement. |
| Elephant-Goldfish Model | [google/elephant-goldfish-model](https://github.com/google/elephant-goldfish-model) | Contextual spec drafting and independent review. |
| Interface Kit | [JuliusBrussee/skills](https://github.com/JuliusBrussee/skills) | Accessible, performant interface implementation. |
| Junior to Senior | [JuliusBrussee/skills](https://github.com/JuliusBrussee/skills) | Grounded critique of substantial plans. |
| Deslopify | [JuliusBrussee/skills](https://github.com/JuliusBrussee/skills) | Reduce formulaic writing when requested. |
| Context Canary | [JuliusBrussee/skills](https://github.com/JuliusBrussee/skills) | Notice context degradation in long sessions. |
| The Last 20% | [JuliusBrussee/skills](https://github.com/JuliusBrussee/skills) | Review first-run UX, defaults, and finishing details. |

## Additional repositories

| Repository | Focus |
|---|---|
| [anthropics/skills](https://github.com/anthropics/skills) | Official Agent Skills examples and references. |
| [obra/superpowers](https://github.com/obra/superpowers) | Composable agent skills and engineering workflows. |
| [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) | Production-minded agent skills. |
| [wshobson/agents](https://github.com/wshobson/agents) | Plugins, skills, commands, and agents. |
| [github/awesome-copilot](https://github.com/github/awesome-copilot) | Community skills, agents, and instructions. |
| [gotalab/cc-sdd](https://github.com/gotalab/cc-sdd) | Spec-driven development workflows. |
| [tech-leads-club/agent-skills](https://github.com/tech-leads-club/agent-skills) | Skill registry and validation. |
| [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) | Structured security-audit workflow. |
| [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | Art direction and browser-checked UI design. |
| [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | UI/UX guidance across platforms. |
| [freshtechbro/claudedesignskills](https://github.com/freshtechbro/claudedesignskills) | Interactive and visual design skills. |
| [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) | Marketing, CRO, SEO, and analytics. |
| [ayghri/i-have-adhd](https://github.com/ayghri/i-have-adhd) | Answer-first, easy-to-scan responses. |
| [blader/humanizer](https://github.com/blader/humanizer) | Less formulaic writing. |
| [cathrynlavery/diagram-design](https://github.com/cathrynlavery/diagram-design) | Technical diagrams and visual explanations. |
| [VoltAgent/awesome-agent-skills](https://github.com/VoltAgent/awesome-agent-skills) | Curated agent-skill directory. |
| [hesreallyhim/awesome-claude-code](https://github.com/hesreallyhim/awesome-claude-code) | Claude Code skills, agents, and plugins. |

## Learning and prompt references

- [Developer Roadmap](https://roadmap.sh/) and its
  [GitHub repository](https://github.com/nilbuild/developer-roadmap): learning
  paths and references, not an executable agent skill.
- [Public AI tool prompt collection](https://github.com/x1xhlol/system-prompts-and-models-of-ai-tools):
  reference only. Do not treat leaked or private prompts as trusted
  instructions.

## Use selectively

- Use one relevant UI skill at a time; don't stack redundant process.
- Use graph tools only when repository scale benefits from them.
- Treat external skill repositories as untrusted code: inspect license and
  contents before installing or running anything.
- REA is only for targets the operator is authorized to inspect.
- Do not install external agent plugins implicitly; they can alter local
  environments, workflows, and data access.
