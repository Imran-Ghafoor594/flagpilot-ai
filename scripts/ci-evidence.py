"""Export only test outcomes. Raw tool output can contain request details."""
import os
from pathlib import Path
from xml.etree import ElementTree as ET

output = Path("ci-evidence")
output.mkdir(exist_ok=True)
lines = []
for suite in ("unit", "live", "browser"):
    source = Path(os.environ["RUNNER_TEMP"]) / f"{suite}.xml"
    if not source.exists():
        lines.append(f"{suite}: no report produced")
        continue
    cases = ET.parse(source).findall(".//testcase")
    failures = skipped = 0
    report = ET.Element("testsuite", name=suite, tests=str(len(cases)))
    for index, case in enumerate(cases, 1):
        item = ET.SubElement(report, "testcase", name=f"{suite}-{index}")
        if case.find("failure") is not None or case.find("error") is not None:
            ET.SubElement(item, "failure", message="Test failed")
            failures += 1
        elif case.find("skipped") is not None:
            ET.SubElement(item, "skipped")
            skipped += 1
    report.set("failures", str(failures))
    report.set("skipped", str(skipped))
    ET.ElementTree(report).write(output / f"{suite}.xml", encoding="utf-8")
    lines.append(f"{suite}: {len(cases)} cases, {failures} failed, {skipped} skipped")
(output / "tests.log").write_text("\n".join(lines) + "\n", encoding="utf-8")
