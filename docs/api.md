# API Documentation

## GET /health

Returns server status and local storage paths.

## POST /query

Request:

```json
{
  "query": "כמה זה 3 אמות לפי חזון איש?",
  "topK": 5
}
```

Response for a direct conversion:

```json
{
  "query": "כמה זה 3 אמות לפי חזון איש?",
  "topK": 5,
  "answer": "3 אמות לפי חזון איש הם 172.8 ס״מ.",
  "matches": [],
  "prompt": "",
  "responseMode": "direct"
}
```

## POST /documents

Ingests structured documents directly through the API.

## POST /documents/directory

Indexes files from `documents/READY` for the RAG layer.

```json
{
  "directoryPath": "./documents/READY"
}
```

Use this only when an OpenAI API key is configured.
