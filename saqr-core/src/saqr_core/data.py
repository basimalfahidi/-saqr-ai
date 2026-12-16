"""Utilities for loading authorized plain-text training corpora."""
from __future__ import annotations

from pathlib import Path
import torch
from torch.utils.data import Dataset


def read_texts(data_dir: str | Path) -> list[str]:
    root = Path(data_dir)
    if not root.exists():
        raise FileNotFoundError(f"Data directory does not exist: {root}")
    texts = []
    for path in sorted(root.rglob("*.txt")):
        text = path.read_text(encoding="utf-8", errors="replace").strip()
        if text:
            texts.append(text)
    if not texts:
        raise ValueError(f"No non-empty .txt files found under {root}")
    return texts


class TokenBlockDataset(Dataset):
    def __init__(self, token_ids: list[int], context_length: int) -> None:
        if context_length < 2:
            raise ValueError("context_length must be at least 2")
        self.tokens = torch.tensor(token_ids, dtype=torch.long)
        self.context_length = context_length
        self.count = max(0, (len(self.tokens) - 1) // context_length)

    def __len__(self) -> int:
        return self.count

    def __getitem__(self, index: int) -> tuple[torch.Tensor, torch.Tensor]:
        start = index * self.context_length
        chunk = self.tokens[start : start + self.context_length + 1]
        return chunk[:-1], chunk[1:]
