# Architecture

```txt
User Question
    ↓
/query endpoint
    ↓
Direct converter attempt
    ├── if supported conversion: return exact numeric answer
    ↓
RAG fallback
    ├── retrieve relevant chunks
    ├── build grounded prompt
    └── answer with LLM using retrieved context
```

## Key architectural idea

The converter is deterministic. The AI is not responsible for arithmetic or deciding numeric halachic values.

This avoids a common AI problem: hallucinated measurements.

## Data layers

- `knowledge/halachic-measurements.json` — structured reviewable measurement data.
- `Backend/src/2-utils/measurement-knowledge.ts` — deterministic conversion logic.
- `documents/READY` — Markdown/text files for RAG context.
- `data/` — generated runtime storage and vector index, not committed.
