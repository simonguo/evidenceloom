"""Freeze localized offline demo conclusions using the normal memory schema.

Run after editing frontend/src/features/report-export/fixtures/demo-conclusions.json.
The existing numeric/context artifacts are retained as opaque strings.
"""

from copy import deepcopy
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))


def generate():
    from tradingagents.memory.schema import make_artifact, make_component, validate_bundle

    directory = ROOT / "frontend/src/features/report-export/fixtures"
    conclusions = json.loads((directory / "demo-conclusions.json").read_text(encoding="utf-8"))
    original = json.loads(
        (ROOT / "tests/fixtures/memory_bundle_v1.json").read_text(encoding="utf-8")
    )
    localized = {}
    for language, text in conclusions.items():
        bundle = deepcopy(original)
        snapshot = bundle["decision_snapshot"]
        artifact = make_artifact("text", text)
        snapshot["artifacts"] = {artifact["sha256"]: artifact}
        snapshot["contract"]["decision_text_sha256"] = artifact["sha256"]
        snapshot["contract"] = make_component(snapshot["contract"], "contract_sha256")
        snapshot["decision"].update(
            decision_text_sha256=artifact["sha256"],
            contract_sha256=snapshot["contract"]["contract_sha256"],
        )
        snapshot["decision"] = make_component(snapshot["decision"], "decision_sha256")
        bundle["decision_snapshot"] = make_component(snapshot, "snapshot_sha256")
        bundle = make_component(bundle, "bundle_sha256")
        validate_bundle(bundle)
        localized[language] = {
            "decision_snapshot": bundle["decision_snapshot"],
            "bundle_sha256": bundle["bundle_sha256"],
        }
    (directory / "demo-memory.json").write_text(
        json.dumps(localized, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    generate()
