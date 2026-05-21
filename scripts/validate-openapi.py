#!/usr/bin/env python3
"""Validate an OpenAPI 3.x spec against the api-design skill rules.

Exits 0 if no violations, 1 if violations. See --help.
"""
import argparse
import json
import re
import sys
from pathlib import Path

try:
    import yaml
except ImportError:
    sys.stderr.write(
        "PyYAML required. Install with: pip install -r scripts/requirements.txt\n"
    )
    sys.exit(2)

VERB_PATTERN = re.compile(r"^(get|create|update|delete|list|fetch|remove|find)[A-Z]")
STANDARD_METHODS = {"get", "post", "put", "patch", "delete", "head", "options"}


def load(path: Path):
    text = path.read_text()
    if path.suffix in (".yaml", ".yml"):
        return yaml.safe_load(text)
    return json.loads(text)


def check(spec, file_label):
    violations = []
    paths = spec.get("paths", {}) or {}

    for url, item in paths.items():
        for seg in url.strip("/").split("/"):
            base = seg.split(":")[0]
            if VERB_PATTERN.match(base):
                violations.append(
                    f"{file_label}:{url}: naming: segment '{seg}' looks like a verb; "
                    "use a noun path + HTTP method, or a custom method ':verb' suffix"
                )

        for method, op in (item or {}).items():
            if method.startswith("x-") or method == "parameters":
                continue
            method_lower = method.lower()
            if method_lower not in STANDARD_METHODS:
                violations.append(
                    f"{file_label}:{url}: method: non-standard HTTP method '{method}'"
                )
                continue
            op = op or {}
            if method_lower in ("get", "head", "options") and "requestBody" in op:
                violations.append(
                    f"{file_label}:{url}.{method}: method: "
                    f"{method.upper()} must not have a request body"
                )
            responses = op.get("responses", {}) or {}
            if not any(str(code).startswith("2") for code in responses):
                violations.append(
                    f"{file_label}:{url}.{method}: status: operation must declare at least one 2xx response"
                )
            for code, resp in responses.items():
                if str(code).startswith(("4", "5")):
                    content = (resp or {}).get("content", {}) or {}
                    if not any(ct.startswith("application/problem") for ct in content):
                        violations.append(
                            f"{file_label}:{url}.{method}.{code}: error_schema: "
                            "error response should use application/problem+json (RFC 7807)"
                        )
    return violations


def main():
    parser = argparse.ArgumentParser(
        description="Validate an OpenAPI 3.x spec against the api-design skill rules."
    )
    parser.add_argument("spec", help="Path to OpenAPI YAML or JSON file")
    args = parser.parse_args()

    path = Path(args.spec)
    if not path.exists():
        sys.stderr.write(f"file not found: {path}\n")
        sys.exit(2)

    spec = load(path)
    violations = check(spec, str(path))
    for v in violations:
        print(v)
    sys.exit(1 if violations else 0)


if __name__ == "__main__":
    main()
