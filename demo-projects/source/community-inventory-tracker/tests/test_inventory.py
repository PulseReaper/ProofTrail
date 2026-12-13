import pytest

from src.inventory import apply_update


def test_new_sku_is_added():
    result = apply_update({}, {"sku": "blankets", "quantity": 8, "updated_at": "2026-01-01T10:00:00Z"})
    assert result["blankets"]["quantity"] == 8


def test_negative_quantity_is_rejected():
    with pytest.raises(ValueError, match="non-negative"):
        apply_update({}, {"sku": "blankets", "quantity": -1, "updated_at": "2026-01-01T10:00:00Z"})


def test_missing_fields_are_rejected():
    with pytest.raises(ValueError, match="quantity"):
        apply_update({}, {"sku": "blankets", "updated_at": "2026-01-01T10:00:00Z"})


def test_caller_records_are_not_mutated():
    original = {}
    apply_update(original, {"sku": "water", "quantity": 12, "updated_at": "2026-01-01T10:00:00Z"})
    assert original == {}


def test_newest_update_wins_conflict():
    records = {"water": {"sku": "water", "quantity": 12, "updated_at": "2026-01-01T10:00:00Z"}}
    result = apply_update(records, {"sku": "water", "quantity": 20, "updated_at": "2026-01-01T11:00:00Z"})
    assert result["water"]["quantity"] == 20
