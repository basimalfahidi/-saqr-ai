# SAQR Core — from-scratch language model

SAQR Core is an isolated research project for building a small decoder-only language model from randomly initialized weights. It does **not** change the existing SAQR AI app or its Gemini integration.

## What this first milestone is

- A minimal PyTorch causal Transformer (GPT-style decoder).
- A trainable tokenizer workflow using the open-source `tokenizers` library.
- A next-token language-model training loop with checkpoints and resume support.
- Small tests for tensor shapes and causal attention.

This is a proof of concept, not a ChatGPT/Gemini competitor yet. A tiny model trained on a small corpus will produce limited, often incoherent text. Capability comes from model scale, high-quality licensed data, compute, evaluation, and later instruction tuning.

## Requirements

- Python 3.10+
- PyTorch 2.2+
- Install dependencies:

```bash
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\\Scripts\\activate
pip install -e ".[dev]"
```

## Quick start

1. Put text files you have the right to use in `data/raw/` (one or more `.txt` files).
2. Train a tokenizer:

```bash
python -m saqr_core.tokenizer --input-dir data/raw --output data/tokenizer.json --vocab-size 8000
```

3. Train the tiny model:

```bash
python -m saqr_core.train --config config/tiny.yaml --data-dir data/raw --tokenizer data/tokenizer.json
```

4. Run tests:

```bash
pytest
```

Training can be slow or impossible on CPU. A free hosted GPU notebook may help with experiments, but availability, session length, and quotas are not guaranteed.

## Data, privacy, and licensing

Use only public-domain, permissively licensed, or otherwise authorized data. Keep a record of each source, license, collection date, and filtering steps. Do not upload private conversations, personal data, credentials, or copyrighted corpora without permission. Deduplicate and filter unsafe or low-quality material before training.

## Roadmap

1. Verify the model and training loop on a tiny authorized corpus.
2. Build Arabic/English tokenizer evaluation and data-quality checks.
3. Add validation loss, perplexity, deterministic sampling, and experiment tracking.
4. Scale carefully, then instruction-tune on licensed instruction data.
5. Add retrieval, tools, and search as separate system capabilities; these are not learned automatically by pretraining.

## Safety boundary

This directory is separate from the deployed app. No deployment, merge, production configuration, API keys, or changes to the app's existing model provider are included in this milestone.
