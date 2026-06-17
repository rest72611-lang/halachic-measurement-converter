# Portfolio Description

## Short version

Full-stack Halachic Measurement Converter with deterministic calculation logic, structured JSON knowledge base and optional RAG/AI explanations.

## Detailed version

Built a Hebrew full-stack converter for halachic measurements such as אמה, טפח, סאה, קב, דינר, סלע and בית סאה.

The system separates responsibilities clearly:

- JSON knowledge base as the source of truth
- Backend calculation engine for deterministic answers
- Markdown documents for RAG explanations
- CLI ingestion script for preparing documents
- React frontend for asking questions and displaying answers

The AI layer is intentionally not used as the numeric authority. It is used only as an optional explanation layer when a question requires contextual RAG.

## Why it matters

This project shows backend/system thinking, not just UI work. It demonstrates data modeling, domain logic, API design, RAG architecture and safe use of AI.
