# LegalAI – Indian Judicial NLP Workbench

Maintainer: [Sisir Raj](https://github.com/sisirraj03)

LegalAI is a local legal research and document analysis project built with Python,
FastAPI, Scikit-learn, React and Vite. This standalone version was adapted with
permission from the original shared Colab project, with AI assistance.

## Features

- Stream and index Indian Supreme Court judgments from Hugging Face.
- Retrieve judgments using TF-IDF and cosine similarity, with filters.
- Upload and extract text from PDF documents.
- Extract statutory sections and selected entities using regular expressions.
- Find similar cases and compare judgments.
- Train a TF-IDF + SGD classification model and view real evaluation metrics.

## Run on Windows

Install Python 3.11 or 3.12 and Node.js 22 LTS. Open this folder in VS Code.

### Terminal 1 – backend (PowerShell)

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend_api:app --host 127.0.0.1 --port 8000
```

If you installed Python 3.11 instead, use `py -3.11` in the first command.

### Terminal 2 – frontend (PowerShell)

```powershell
cd legalai-frontend
npm install
npm run dev
```

Open http://localhost:5173 in your browser. Backend API docs are at
http://127.0.0.1:8000/docs. Keep both terminals running.

## Getting started

1. On Dashboard, select 300 judgments, choose all years, and click Load & Index Corpus. The all-years mode aims to collect half before 2000 and half from 2000 onward, across decade bands through 2025. Smaller year bands are used for 2020–2024 and 2025. Each band has a bounded scan; spare clean records can fill shortages. Actual loaded coverage and counts by year appear on the dashboard. Either period can be selected alone. This is a sample, not a complete live record of all Supreme Court judgments.
2. Wait for the index to be ready (internet access is required for Hugging Face).
3. Search for a legal term, open a result, or compare two cases.
4. Upload a text-based PDF under Document Management.
5. Under Model Training & Eval, select Labelled Indian High Court cases and train the case-type classifier. This separate dataset is cached locally. The original Supreme Court search corpus is unchanged. You may also train on the search corpus if it contains enough labels.

## Project structure

```
LegalAI/
  backend_api.py         # FastAPI, dataset loading and ML/NLP logic
  requirements.txt       # Python dependencies
  legalai-frontend/      # React UI and Vite development server
  tests/                 # Offline backend smoke tests
```

## Dataset and limitations

Data source: https://huggingface.co/datasets/therajasekhar/india-public-supreme-court-judgments
Check its source terms before redistribution. No dataset or pretrained classifier
is bundled. The latest public judgment corpus is saved in local_data/corpus.json.gz and restored on backend restart. Uploaded PDFs, searches, and evaluation metrics remain in memory. Trained model files are written to saved_models/. Local data and model files are Git-ignored.
The loader filters heavily noisy text using a heuristic and prioritizes existing source labels. It may return fewer judgments than requested. Category labels come from one metadata field (case type or disposal outcome), never invented labels. Classification uses only labelled judgments. Older documents are still supported; text extraction can contain OCR errors.
Similarity is lexical TF-IDF, not a deep semantic model. Section and entity
extraction are rule-based and lack annotated evaluation data. Scanned PDFs
without a text layer do not receive OCR. This is a research/learning project,
not a substitute for professional legal judgment.

## Tests

After installing the Python dependencies, run:
```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests
```

### Separate training source

The case-type classifier can use the high_courts configuration of [overthelex/indian-court-decisions](https://huggingface.co/datasets/overthelex/indian-court-decisions), using its case_type metadata (not invented labels). Data is sourced from Dattam Labs / AWS Open Data under CC BY 4.0. The bounded sample is not a representative benchmark of all Indian courts. Evaluation measures held-out documents from the selected source, not accuracy on the unlabelled Supreme Court corpus. Case-type labels may be extracted metadata and may contain errors. This is document categorization, not future judgment prediction.

Case titles may be extracted from clear captions in the original text; unclear captions retain the judgment reference. Verify extracted titles against the original judgment.
