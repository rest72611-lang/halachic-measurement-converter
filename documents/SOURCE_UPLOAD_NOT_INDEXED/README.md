# Uploaded source files

These are the files supplied by the user during cleanup.

They are kept outside `documents/READY` on purpose. The current product direction is a halachic measurement converter, while the uploaded OCR text appears to be a separate Talmud/commentary text sample.

For RAG ingestion, put only relevant UTF-8 text or Markdown files in `documents/READY`.

TIFF files are not indexed directly by this project. Converting them to PDF would create a scanned PDF unless OCR is added, so it would not improve retrieval. Use OCR/text extraction first, then index the resulting `.txt`/`.md` file.
