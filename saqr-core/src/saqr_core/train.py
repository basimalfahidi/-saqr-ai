"""Train SAQR Core from randomly initialized weights."""
from __future__ import annotations

import argparse
import random
from pathlib import Path

import torch
import yaml
from torch.utils.data import DataLoader, random_split
from tokenizers import Tokenizer

from .data import TokenBlockDataset, read_texts
from .model import SaqrLanguageModel


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", required=True)
    parser.add_argument("--data-dir", required=True)
    parser.add_argument("--tokenizer", required=True)
    parser.add_argument("--resume", default=None)
    args = parser.parse_args()

    config = yaml.safe_load(Path(args.config).read_text(encoding="utf-8"))
    seed = int(config.get("seed", 42))
    random.seed(seed)
    torch.manual_seed(seed)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    tok = Tokenizer.from_file(args.tokenizer)
    texts = read_texts(args.data_dir)
    encoded = tok.encode("\n\n".join(texts)).ids
    context = int(config["model"]["context_length"])
    dataset = TokenBlockDataset(encoded, context)
    if len(dataset) < 2:
        raise ValueError("Not enough tokens for at least two training blocks; add more text.")
    val_count = max(1, int(len(dataset) * float(config["training"]["validation_fraction"])))
    train_count = len(dataset) - val_count
    if train_count < 1:
        raise ValueError("Corpus too small after validation split.")
    train_set, val_set = random_split(
        dataset, [train_count, val_count],
        generator=torch.Generator().manual_seed(seed),
    )
    train_cfg = config["training"]
    train_loader = DataLoader(train_set, batch_size=int(train_cfg["batch_size"]), shuffle=True)
    val_loader = DataLoader(val_set, batch_size=int(train_cfg["batch_size"]))
    model_cfg = dict(config["model"])
    model_cfg["vocab_size"] = tok.get_vocab_size()
    model = SaqrLanguageModel(**model_cfg).to(device)
    optimizer = torch.optim.AdamW(
        model.parameters(), lr=float(train_cfg["learning_rate"]),
        weight_decay=float(train_cfg["weight_decay"]),
    )
    start_epoch = 0
    if args.resume:
        checkpoint = torch.load(args.resume, map_location=device)
        model.load_state_dict(checkpoint["model"])
        optimizer.load_state_dict(checkpoint["optimizer"])
        start_epoch = int(checkpoint.get("epoch", -1)) + 1

    checkpoint_dir = Path(train_cfg["checkpoint_dir"])
    checkpoint_dir.mkdir(parents=True, exist_ok=True)
    log_every = int(train_cfg["log_every"])
    for epoch in range(start_epoch, int(train_cfg["epochs"])):
        model.train()
        for step, (x, y) in enumerate(train_loader, start=1):
            x, y = x.to(device), y.to(device)
            optimizer.zero_grad(set_to_none=True)
            _, loss = model(x, y)
            assert loss is not None
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), float(train_cfg["grad_clip"]))
            optimizer.step()
            if step % log_every == 0:
                print(f"epoch={epoch + 1} step={step} train_loss={loss.item():.4f}")

        model.eval()
        losses = []
        with torch.no_grad():
            for x, y in val_loader:
                _, loss = model(x.to(device), y.to(device))
                if loss is not None:
                    losses.append(loss.item())
        val_loss = sum(losses) / max(1, len(losses))
        print(f"epoch={epoch + 1} validation_loss={val_loss:.4f} device={device}")
        path = checkpoint_dir / f"saqr-core-epoch-{epoch + 1}.pt"
        torch.save({
            "epoch": epoch, "model": model.state_dict(),
            "optimizer": optimizer.state_dict(), "config": config,
            "tokenizer": str(args.tokenizer), "validation_loss": val_loss,
        }, path)
        print(f"checkpoint={path}")


if __name__ == "__main__":
    main()
