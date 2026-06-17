# Halachic Measurements Knowledge Layer

This document is the RAG-ready explanatory layer for the Halachic Measurement Converter.

The structured JSON file `knowledge/halachic-measurements.json` is the source of truth for deterministic calculations. This Markdown file gives the AI/RAG layer explanatory context, terminology and boundaries.

## Core principle

The AI is not the source of truth for numeric measurements. Numeric conversion should be done by the deterministic converter engine using the structured JSON knowledge base.

The RAG layer is used for:

- Explaining what a unit means.
- Explaining that different halachic opinions may use different values.
- Explaining which scanned source tables are mapped into the JSON.
- Answering broader explanatory questions when direct calculation is not enough.

## Length units

The project maps traditional length units such as:

- אצבע
- טפח
- זרת
- אמה
- קנה
- מיל
- פרסה

The currently verified numeric values are strongest for:

- רבי חיים נאה
- חזון איש

Other opinions such as רמבם, אגרות משה, צלח and חתם סופר are represented in the JSON structure, but some exact numeric values are intentionally marked as `needsVerification` until OCR/manual extraction is completed.

## Volume units

The volume table uses `קב` as the internal base unit.

Core ratios:

| Unit | Hebrew | Value in kav |
|---|---|---:|
| רביעית | reviit | 0.0625 |
| לוג | log | 0.25 |
| קב | kav | 1 |
| עשרון | issaron | 1.8 |
| הין | hin | 3 |
| סאה | seah | 6 |
| איפה | eifah | 18 |
| לתך | letech | 90 |
| כור | kor | 180 |

Example: one סאה equals 6 קבים.

## Area units

The area table uses `בית סאה` as the internal base unit.

Mapped units include:

- בית רובע
- בית קב
- בית סאה
- בית סאתיים
- בית לתך
- בית כור

These are useful for questions such as: כמה בתי קב יש בבית סאה?

## Weight units

The weight table uses `סלע` as the internal base unit.

Core verified ratios:

| Unit | Hebrew | Value in sela |
|---|---|---:|
| דינר | dinar | 0.25 |
| סלע | sela | 1 |
| מנה | maneh | 25 |
| כיכר | kikar | 1500 |

Some additional units, such as שקל and קנטר, are represented structurally and marked for verification where needed.

## Source workflow

Original scanned TIF files are stored in:

`documents/SOURCE_UPLOAD_NOT_INDEXED/original-tif`

They are not indexed directly because they are image/binary files. To become RAG-ready, they need:

TIF image → OCR → manual cleanup → Markdown / JSON → ingestion

The current RAG-ready text lives in:

`documents/READY/halachic-measurements-knowledge.md`

## Safe answer policy

When the converter has exact structured data, it should answer directly.

When the exact value is not verified, the system should say that the item exists in the source-table structure but the exact value still requires verification.
