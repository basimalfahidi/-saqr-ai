"""Train and load a BPE tokenizer from local, authorized text files."""
from __future__ import annotations

import argparse
from pathlib import Path
from tokenizers import Tokenizer, models, trainers, pre_tokenizers, decoders
from .data import read_texts


def train_tokenizer(input_dir: str, output: str, vocab_size: int = 8000) -> None:
    tokenizer = Tokenizer(models.BPE(unk_token="[UNK]"))
    tokenizer.pre_tokenizer = pre_tokenizers.ByteLevel(add_prefix_space=False)
    tokenizer.decoder = decoders.ByteLevel()
    trainer = trainers.BpeTrainer(
        vocab_size=vocab_size,
        min_frequency=2,
        special_tokens=["[PAD]", "[UNK]", "[BOS]", "[EOS]"],
    )
    tokenizer.train_from_iterator(read_texts(input_dir), trainer=trainer)
    Path(output).parent.mkdir(parents=True, exist_ok=True)
    tokenizer.save(output)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input-dir", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--vocab-size", type=int, default=8000)
    args = parser.parse_args()
    train_tokenizer(args.input_dir, args.output, args.vocab_size)
    print(f"Saved tokenizer to {args.output}")


if __name__ == "__main__":
    main()
