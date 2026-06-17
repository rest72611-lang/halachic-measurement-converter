# Recommended RAG Format for Halachic Measurements

The project has two data layers:

1. **Structured converter data** — numeric values used by deterministic code.
2. **RAG explanation documents** — Markdown/text context used when the user asks for explanations.

## Best files for RAG

Use:

- `.md`
- `.txt`
- API-submitted JSON documents through `/documents`

Avoid indexing directly:

- `.tif`
- scanned PDFs without OCR
- images without extracted text
- huge noisy OCR files unrelated to the product domain

## Good RAG record structure

Each record should be short, clear and focused.

```txt
נושא: אמה
קטגוריה: מידות אורך
שיטה: חזון איש
ערך: 57.6
יחידה: ס״מ
כלל חישוב: 1 אמה = 6 טפחים = 24 אצבעות
מילות חיפוש: אמה, אמות, טפח, טפחים, חזון איש
הערה: החישוב המדויק מתבצע במנוע ההמרה הדטרמיניסטי.
```

## Why not only JSON text?

For a converter, text alone is not enough. The system needs numeric fields and relationships.

A better structured data model is:

```json
{
  "id": "amah",
  "hebrewName": "אמה",
  "dimension": "length",
  "unit": "cm",
  "aliases": ["אמה", "אמות"],
  "values": {
    "חזון איש": 57.6,
    "רבי חיים נאה": 48
  }
}
```

## TIFF / PDF recommendation

Do not convert TIFF images to PDF just for RAG.

A scanned PDF is still an image. The useful step is OCR:

```txt
TIFF / scanned PDF
   ↓ OCR
clean UTF-8 text / Markdown
   ↓ documents/READY
RAG index
```
