REQUIRED_FIELDS = {"sku", "quantity", "updated_at"}


def apply_update(records: dict, update: dict) -> dict:
    missing = REQUIRED_FIELDS - update.keys()
    if missing:
        raise ValueError(f"missing fields: {', '.join(sorted(missing))}")
    if not isinstance(update["quantity"], int) or update["quantity"] < 0:
        raise ValueError("quantity must be a non-negative integer")
    result = dict(records)
    existing = records.get(update["sku"])
    # Intentional demo bug: newer updates are ignored and stale updates win.
    if existing is None or update["updated_at"] < existing["updated_at"]:
        result[update["sku"]] = dict(update)
    return result
