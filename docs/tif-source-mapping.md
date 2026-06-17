# TIF Source Mapping

The uploaded TIF files are preserved as original source material, but they are not directly indexed by the RAG pipeline because they are scanned image/binary files.

## Why not index TIF directly?

A TIF scan is an image, not reliable searchable text. For RAG, each source needs to be converted into clean text first.

Required pipeline:

```text
TIF scan
↓
OCR
↓
Manual correction
↓
Structured JSON for calculations
↓
Markdown for RAG explanation
↓
npm run ingest
```

## Current mapping status

| Source file | Visible topic | JSON mapping | Status |
|---|---|---|---|
| uploaded-page-01.tif | Length units by opinion | `lengthUnits` | Partially verified |
| uploaded-page-02.tif | Volume units by opinion | `volumeUnits` | Partially verified |
| uploaded-page-03.tif | Volume unit ratios | `volumeUnits` | Core ratios mapped |
| uploaded-page-04.tif | Area units | `areaUnits` | Core structure mapped |
| uploaded-page-05.tif | Small length/volume table | `lengthUnits`, `volumeUnits` | Partially verified |
| uploaded-page-06.tif | Weight unit ratios | `weightUnits` | Core ratios mapped |
| uploaded-page-07.tif | Weight/area values by opinion | `weightUnits`, `areaUnits` | Partially verified |

## Important note

The JSON is synchronized with the TIF files at the level of domain structure, unit names, categories and core verified ratios. Some exact values from the scanned tables still require OCR/manual verification and are marked as `needsVerification` in the JSON.
