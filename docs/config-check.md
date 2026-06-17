# Configuration Check

## Environment files

`.env.example` is only a template and is committed to GitHub.

`.env` is the real local file and must not be committed.

## Default behavior

The direct converter works without OpenAI because it reads from:

```text
knowledge/halachic-measurements.json
```

OpenAI is required only for RAG/AI explanations and vector retrieval.

## Required checks before GitHub

```bash
npm install
npm run ingest
npm run build
npm run dev
```

Open in browser:

```text
http://localhost:5173
```

Check backend:

```text
http://localhost:3001/health
```

## What should not be committed

```text
.env
node_modules/
dist/
data/documents.json
data/index/
```

## What should be committed

```text
.env.example
package.json
package-lock.json
README.md
src / Backend / frontend
knowledge/halachic-measurements.json
documents/READY/*.md
documents/SOURCE_UPLOAD_NOT_INDEXED/original-tif/*.tif
docs/*.md
scripts/ingest-documents.ts
```
