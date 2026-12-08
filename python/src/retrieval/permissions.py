from ..config import load_permissions

_permissions: dict[str, list[str]] | None = None


def is_permitted(adviser_id: str, client_id: str) -> bool:
    global _permissions
    if _permissions is None:
        _permissions = load_permissions()
    return client_id in _permissions.get(adviser_id, [])
