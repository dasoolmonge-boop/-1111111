import json
import os
from typing import Dict, List

from .config import ADMIN_IDS, STAFF_DB_PATH


def _ensure_file() -> None:
  """Создать файл с базовой структурой, если его нет."""
  if not os.path.exists(STAFF_DB_PATH):
    data = {
      "admins": ADMIN_IDS,
      "couriers": [],
    }
    with open(STAFF_DB_PATH, "w", encoding="utf-8") as f:
      json.dump(data, f, ensure_ascii=False, indent=2)


def _load() -> Dict[str, List[int]]:
  _ensure_file()
  with open(STAFF_DB_PATH, "r", encoding="utf-8") as f:
    return json.load(f)


def _save(data: Dict[str, List[int]]) -> None:
  with open(STAFF_DB_PATH, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)


def get_admin_ids() -> List[int]:
  data = _load()
  return list({*ADMIN_IDS, *data.get("admins", [])})


def get_courier_ids() -> List[int]:
  data = _load()
  return data.get("couriers", [])


def add_admin(user_id: int) -> None:
  data = _load()
  admins = set(data.get("admins", []))
  admins.add(user_id)
  data["admins"] = sorted(admins)
  _save(data)


def add_courier(user_id: int) -> None:
  data = _load()
  couriers = set(data.get("couriers", []))
  couriers.add(user_id)
  data["couriers"] = sorted(couriers)
  _save(data)


def get_role(user_id: int) -> str:
  if user_id in get_admin_ids():
    return "admin"
  if user_id in get_courier_ids():
    return "courier"
  return "user"

