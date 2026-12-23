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

1. On Dashboard, select 300 judgments and click Load & Index Corpus.
2. Wait for the index to be ready (internet access is required for Hugging Face).
3. Search for a legal term, open a result, or compare two cases.
4. Upload a text-based PDF under Document Management.
5. Under Model Training & Eval, train the classifier and view the metrics.
   Select a larger corpus if there are too few samples per category.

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
is bundled. Corpus, uploaded documents and metrics are held in memory and reset
when the backend restarts. Trained model files are written to saved_models/.
Similarity is lexical TF-IDF, not a deep semantic model. Section and entity
extraction are rule-based and lack annotated evaluation data. Scanned PDFs
without a text layer do not receive OCR. This is a research/learning project,
not a substitute for professional legal judgment.

## Tests

After installing the Python dependencies, run:
```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests
```
