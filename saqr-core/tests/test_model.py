import torch
import pytest

from saqr_core.model import SaqrLanguageModel


def make_model():
    return SaqrLanguageModel(
        vocab_size=128, context_length=16, d_model=32,
        n_heads=4, n_layers=2, dropout=0.0,
    )


def test_forward_shapes_and_loss():
    model = make_model()
    tokens = torch.randint(0, 128, (2, 12))
    logits, loss = model(tokens, tokens)
    assert logits.shape == (2, 12, 128)
    assert loss is not None and torch.isfinite(loss)


def test_rejects_context_overflow():
    model = make_model()
    with pytest.raises(ValueError):
        model(torch.zeros((1, 17), dtype=torch.long))


def test_parameter_count_is_positive():
    assert make_model().parameter_count() > 0
