# Prompt Content Quality Rules

Rules that every prompt in the catalogue and every posted prompt should follow to produce reliable agent results.

## 1. Guarantee the Prompt Stays in the Agent's Context

**Rule:** Every prompt must instruct the agent to record its plan in a file on disk and re-read that file at the end of the run to verify the result—never relying solely on conversation memory, because context compaction or long sessions can silently drop earlier instructions.

**Example:** `visual-identity-aligner` (`C:\Users\KARIN\.agents\skills\visual-identity-aligner\SKILL.md`).

## 2. Avoid Abstract Instructions

**Rule:** State what the output must satisfy in concrete, checkable terms rather than philosophical or abstract guidance. Abstract instructions give the model no verifiable criteria, adding tokens and latency without improving results.

## 3. Define Criteria, Not Reasoning Process

**Rule:** Define the architectural criteria the result must meet rather than scripting the model's internal thought process. Forcing deterministic models to emulate non-linear human reasoning creates cognitive friction, higher latency, and token bleed without improving output quality.
