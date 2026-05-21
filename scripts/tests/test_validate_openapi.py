"""Tests for validate-openapi.py."""
import subprocess
import sys
import pathlib

HERE = pathlib.Path(__file__).parent
SCRIPT = HERE.parent / "validate-openapi.py"


def run(fixture):
    result = subprocess.run(
        [sys.executable, str(SCRIPT), str(HERE / "fixtures" / fixture)],
        capture_output=True,
        text=True,
    )
    return result.returncode, result.stdout, result.stderr


def test_good_spec_passes():
    code, out, err = run("good.yaml")
    assert code == 0, f"expected 0, got {code}\n{out}\n{err}"


def test_bad_naming_fails():
    code, out, err = run("bad-naming.yaml")
    assert code != 0
    assert "naming" in (out + err).lower()


def test_bad_method_fails():
    code, out, err = run("bad-method.yaml")
    assert code != 0
    combined = (out + err).lower()
    assert "method" in combined or "status" in combined
