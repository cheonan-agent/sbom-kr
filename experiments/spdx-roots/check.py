"""Compare SPDX 2.3 subject encodings with sbom-kr and a local lib4sbom checkout."""

import argparse
import csv
import hashlib
import json
import subprocess
import sys
import tempfile
import zipfile
from collections import Counter
from pathlib import Path

from jsonschema import Draft7Validator

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE_SHA256 = "506beaffb244b6c59a8fff2d430e70453aca655ea3de9e3961d3057282802327"


def samples():
    for name in (
        "contracts/inputs/repo.spdx.json",
        "fixtures/express.redacted.spdx.json",
    ):
        path = ROOT / name
        yield path.name, json.loads(path.read_bytes())
    archive = ROOT / "experiments/generators/npm-inventories.zip"
    if hashlib.sha256(archive.read_bytes()).hexdigest() != ARCHIVE_SHA256:
        raise ValueError("Unexpected generator archive")
    with zipfile.ZipFile(archive) as z:
        for name in ("express-app.trivy.spdx.json", "sbom-kr.trivy.spdx.json"):
            yield name, json.loads(z.read(name))


def variants(doc):
    edges = doc["relationships"]
    (root,) = [r for r in edges if r["relationshipType"] == "DESCRIBES"]
    if root["spdxElementId"] != doc["SPDXID"] or "documentDescribes" in doc:
        raise ValueError("Expected one explicit document subject")
    target = root["relatedSpdxElement"]
    other = [r for r in edges if r is not root]
    inverse = {
        "spdxElementId": target,
        "relationshipType": "DESCRIBED_BY",
        "relatedSpdxElement": doc["SPDXID"],
    }
    yield "explicit", doc
    yield "shorthand", dict(doc, relationships=other, documentDescribes=[target])
    yield "inverse", dict(doc, relationships=[inverse, *other])
    yield "both", dict(doc, documentDescribes=[target])
    yield "no-subject", dict(doc, relationships=other)


def compare_profiles(path):
    run = subprocess.run(
        ["node", ROOT / "dist/cli.mjs", "compare", path, "--json"],
        capture_output=True,
        timeout=30,
    )
    if run.returncode not in (0, 1):
        raise RuntimeError(run.stderr.decode("utf-8", errors="replace"))
    report = json.loads(run.stdout)
    if run.returncode != report["exitCode"] or len(report["reports"]) != 4:
        raise ValueError("Unexpected CLI response")
    return report


def normalized(edge, document_id):
    source, kind, target = edge["source_id"], edge["type"], edge["target_id"]
    if kind == "DESCRIBED_BY" and target == document_id:
        return target, "DESCRIBES", source
    return source, kind, target


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("checkout", type=Path, help="Path to the lib4sbom repository")
    repo = args.parse_args().checkout.resolve()
    if not (repo / "lib4sbom/parser.py").is_file():
        args.error("Expected a lib4sbom source checkout")
    sys.path.insert(0, str(repo))
    from lib4sbom.parser import SBOMParser

    schema = repo / "lib4sbom/schemas/spdx/2.3-schema.json"
    validator = Draft7Validator(json.loads(schema.read_bytes()))
    out = csv.writer(sys.stdout, lineterminator="\n")
    out.writerow(
        [
            "sample",
            "case",
            "products",
            "reportsOk",
            "expectedEdges",
            "parsedEdges",
            "missing",
            "extra",
        ]
    )
    failures = 0
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "sample.spdx.json"
        for name, original in samples():
            edges = Counter(
                (r["spdxElementId"], r["relationshipType"], r["relatedSpdxElement"])
                for r in original["relationships"]
            )
            for case, doc in variants(original):
                validator.validate(doc)
                text = json.dumps(doc)
                path.write_text(text, encoding="utf-8")
                report = compare_profiles(path)
                if case == "explicit":
                    reference = report
                if case == "no-subject":
                    expected = Counter(
                        {e: n for e, n in edges.items() if e[1] != "DESCRIBES"}
                    )
                    reports_ok = report["productCount"] == 0 and report != reference
                else:
                    expected = edges
                    reports_ok = report["productCount"] == 1 and report == reference

                parser = SBOMParser()
                parser.parse_string(text)
                actual = Counter(
                    normalized(r, doc["SPDXID"]) for r in parser.get_relationships()
                )
                missing = sum((expected - actual).values())
                extra = sum((actual - expected).values())
                out.writerow(
                    [
                        name,
                        case,
                        report["productCount"],
                        int(reports_ok),
                        sum(expected.values()),
                        sum(actual.values()),
                        missing,
                        extra,
                    ]
                )
                if not reports_ok or missing or extra:
                    failures += 1
    return int(failures > 0)


if __name__ == "__main__":
    sys.exit(main())
