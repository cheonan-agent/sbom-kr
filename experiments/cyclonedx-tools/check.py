"""Offline regression probe for service-only tools in CycloneDX JSON.

Usage: python experiments/cyclonedx-tools/check.py PATH_TO_LIB4SBOM
Use a trusted source checkout. No input files are modified.
"""

import argparse
import csv
import json
import subprocess
import sys
from collections import Counter
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from jsonschema import Draft7Validator
from referencing import Registry, Resource
from referencing.jsonschema import DRAFT7

ROOT = Path(__file__).resolve().parents[2]
EXPECTED_ARCHIVE = "506beaffb244b6c59a8fff2d430e70453aca655ea3de9e3961d3057282802327"


def validators(folder):
    registry = Registry()
    for file in sorted(folder.glob("*.json")):
        schema = Resource.from_contents(
            json.loads(file.read_bytes()), default_specification=DRAFT7
        )
        for prefix in (
            "http://cyclonedx.org/schema/",
            "https://cyclonedx.org/schema/",
            "",
        ):
            registry = registry.with_resource(prefix + file.name, schema)
    return {
        version: Draft7Validator(
            json.loads((folder / f"bom-{version}.schema.json").read_bytes()),
            registry=registry,
        )
        for version in ("1.6", "1.7")
    }


def source_inventory(doc):
    return (
        Counter(
            (c.get("bom-ref"), c["name"], c.get("version")) for c in doc["components"]
        ),
        Counter(
            (d["ref"], t) for d in doc["dependencies"] for t in d.get("dependsOn", [])
        ),
    )


def parsed_inventory(doc, parser):
    result = parser().parse(json.dumps(doc))
    inventory = (
        Counter(
            (c.get("bom-ref"), c["name"], c.get("version"))
            for c in result["packages"].values()
        ),
        Counter((r["source_id"], r["target_id"]) for r in result["relationships"]),
    )
    creators = result["document"].get_creator() if result["document"] else []
    return inventory, [name for kind, name in creators if kind == "tool"]


def reports(doc, path):
    path.write_text(json.dumps(doc), encoding="utf-8")
    run = subprocess.run(
        ["node", ROOT / "dist/cli.mjs", "compare", path, "--json"],
        capture_output=True,
        timeout=30,
    )
    if run.returncode not in (0, 1):
        raise RuntimeError(run.stderr.decode("utf-8", errors="replace"))
    result = json.loads(run.stdout)
    if result["exitCode"] != run.returncode or len(result["reports"]) != 4:
        raise ValueError("Unexpected sbom-kr response")
    return result


def author_review_change(before, after):
    # The service replaces generator names and vendors used by the DOC-03 rule.
    if before == after:
        return 0
    cisa = next(r for r in before["reports"] if r["profile"] == "cisa-2026")
    flags = cisa["findings"]
    removed = [
        f for f in flags if f["id"] == "DOC-03" and f["reason"] == "author_review"
    ]
    cisa["findings"] = [f for f in flags if f not in removed]
    if len(removed) != 1 or before != after:
        raise ValueError("Unexpected sbom-kr report change")
    return 1


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("lib4sbom", type=Path)
    opt = args.parse_args()
    repo = opt.lib4sbom.resolve()
    if not (repo / "lib4sbom/cyclonedx/cyclonedx_parser.py").is_file():
        args.error("Expected a lib4sbom source checkout")
    sys.path.insert(0, str(repo))
    from lib4sbom.cyclonedx.cyclonedx_parser import CycloneDXParser

    checks = validators(repo / "lib4sbom/schemas/cyclonedx")
    archive = ROOT / "experiments/generators/npm-inventories.zip"
    if sha256(archive.read_bytes()).hexdigest() != EXPECTED_ARCHIVE:
        raise ValueError("Unexpected fixture archive")
    failures = 0
    out = csv.writer(sys.stdout, lineterminator="\n")
    out.writerow(
        [
            "file",
            "version",
            "packages",
            "edges",
            "parsedPackages",
            "parsedEdges",
            "inventoryOk",
            "creatorOk",
            "krComponents",
            "krExcluded",
            "authorReviewRemoved",
        ]
    )
    with ZipFile(archive) as z, TemporaryDirectory() as tmp:
        path = Path(tmp) / "sample.cdx.json"
        names = sorted(n for n in z.namelist() if n.endswith(".cdx.json"))
        if len(names) != 8:
            raise ValueError("Expected eight CycloneDX fixtures")
        for name in names:
            doc = json.loads(z.read(name))
            validator = checks[doc["specVersion"]]
            validator.validate(doc)
            original = source_inventory(doc)
            if parsed_inventory(doc, CycloneDXParser)[0] != original:
                raise ValueError(f"Original inventory mismatch in {name}")
            before = reports(doc, path)
            doc["metadata"]["tools"] = {
                "services": [{"name": "online-generator", "version": "1.0"}]
            }
            validator.validate(doc)
            result, tools = parsed_inventory(doc, CycloneDXParser)
            creator_ok = tools == ["online-generator#1.0"]
            after = reports(doc, path)
            removed = author_review_change(before, after)
            counts = [sum(c.values()) for c in (*original, *result)]
            out.writerow(
                [
                    name,
                    doc["specVersion"],
                    *counts,
                    int(result == original),
                    int(creator_ok),
                    after["componentCount"],
                    after.get("excludedLockfileCount", 0),
                    removed,
                ]
            )
            failures += int(result != original or not creator_ok)
    return int(failures > 0)


if __name__ == "__main__":
    sys.exit(main())
