"""Freeze localized offline demo conclusions using the normal memory schema.

Run after editing frontend/src/features/report-export/fixtures/demo-conclusions.json.
The existing numeric/context artifacts are retained as opaque strings.
"""

from copy import deepcopy
import json
from pathlib import Path
import sys
from uuid import UUID, uuid5

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))


def generate():
    from tradingagents.memory.schema import make_artifact, make_component, validate_bundle

    directory = ROOT / "frontend/src/features/report-export/fixtures"
    conclusions = json.loads((directory / "demo-conclusions.json").read_text(encoding="utf-8"))
    original = json.loads(
        (ROOT / "tests/fixtures/memory_bundle_v1.json").read_text(encoding="utf-8")
    )
    evidence = json.loads(
        (ROOT / "tests/fixtures/memory_evidence_bundle_v1.json").read_text(encoding="utf-8")
    )
    localized = {}
    for language, text in conclusions.items():
        bundle = deepcopy(original)
        snapshot = bundle["decision_snapshot"]
        artifact = make_artifact("text", text)
        # Each translation has a different decision. Keep both distinct from
        # the original fixture ID used by previously saved demo reports.
        run_id = str(uuid5(UUID(original["run_id"]), f"{language}/{artifact['sha256']}"))
        source = make_component({**evidence, "run_id": run_id}, "bundle_sha256")
        bundle.update(run_id=run_id, evidence_bundle_sha256=source["bundle_sha256"])
        snapshot["run_id"] = run_id
        snapshot["artifacts"] = {artifact["sha256"]: artifact}
        snapshot["contract"]["decision_text_sha256"] = artifact["sha256"]
        snapshot["contract"] = make_component(snapshot["contract"], "contract_sha256")
        snapshot["decision"].update(
            decision_id=run_id,
            run_id=run_id,
            evidence_bundle_sha256=source["bundle_sha256"],
            decision_text_sha256=artifact["sha256"],
            contract_sha256=snapshot["contract"]["contract_sha256"],
        )
        snapshot["decision"] = make_component(snapshot["decision"], "decision_sha256")
        bundle["decision_snapshot"] = make_component(snapshot, "snapshot_sha256")
        bundle = make_component(bundle, "bundle_sha256")
        validate_bundle(bundle)
        localized[language] = {
            "run_id": run_id,
            "evidence_bundle_sha256": source["bundle_sha256"],
            "decision_snapshot": bundle["decision_snapshot"],
            "bundle_sha256": bundle["bundle_sha256"],
        }
    (directory / "demo-memory.json").write_text(
        json.dumps(localized, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    generate()
