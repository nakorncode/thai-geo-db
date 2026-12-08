"""Read every generated data file with third-party readers and compare it with JSON.

Requires: pip install -r scripts/requirements.txt
"""

import csv
import json
import sqlite3
import sys
import xml.etree.ElementTree as ElementTree
from pathlib import Path

import duckdb
import openpyxl
import yaml

DIST = Path(__file__).resolve().parent.parent / "dist"
RELATIONAL = ["provinces", "districts", "subdistricts", "postal-codes"]
failures = []


def text(value):
    """Flatten a value the way tabular formats store it."""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, list):
        return "|".join(value)
    return str(value)


def flat(rows):
    return [{key: text(value) for key, value in row.items()} for row in rows]


def snake(name):
    return "".join(f"_{char.lower()}" if char.isupper() else char for char in name)


def check(label, actual, expected):
    if actual == expected:
        print(f"  ok {label}")
        return
    failures.append(label)
    detail = f"{len(actual)} vs {len(expected)} rows"
    for index, (left, right) in enumerate(zip(actual, expected)):
        if left != right:
            detail = f"row {index}: {left!r} != {right!r}"
            break
    print(f"  FAIL {label}: {detail}")


def read_delimited(path, **options):
    with path.open(encoding="utf-8", newline="") as handle:
        return list(csv.DictReader(handle, **options))


def read_xml(path):
    return [{child.tag: child.text or "" for child in element} for element in ElementTree.parse(path).getroot()]


def read_sheet(path, sheet_name):
    workbook = openpyxl.load_workbook(path, read_only=True)
    rows = workbook[sheet_name].iter_rows(values_only=True)
    header = next(rows)
    result = [{key: text(value) for key, value in zip(header, row)} for row in rows]
    workbook.close()
    return result


def read_parquet(path, fields):
    cursor = duckdb.connect().execute("SELECT * FROM read_parquet(?)", [str(path)])
    columns = [item[0] for item in cursor.description]
    assert columns == [snake(field) for field in fields], f"{path.name} columns: {columns}"
    return [{field: text(value) for field, value in zip(fields, row)} for row in cursor.fetchall()]


def verify_table(stem, label, sheet_path, sheet_name):
    reference = json.loads(Path(f"{stem}.json").read_text(encoding="utf-8"))
    expected = flat(reference)
    fields = list(reference[0])
    print(f"\n== {label}: {len(reference)} rows")

    lines = Path(f"{stem}.jsonl").read_text(encoding="utf-8").splitlines()
    check("jsonl", [json.loads(line) for line in lines], reference)
    check("yaml", yaml.load(Path(f"{stem}.yaml").read_text(encoding="utf-8"), Loader=yaml.CSafeLoader), reference)
    check("csv", read_delimited(Path(f"{stem}.csv")), expected)
    check("xml", read_xml(Path(f"{stem}.xml")), expected)
    check("xlsx", read_sheet(sheet_path, sheet_name), expected)
    check("parquet (duckdb)", read_parquet(Path(f"{stem}.parquet"), fields), expected)

    if label == "records":
        listing = [line.split("\t") for line in Path(f"{stem}.txt").read_text(encoding="utf-8").splitlines()]
        check("txt", listing, [[row[key] for key in ("subdistrict", "district", "province", "postalCode")] for row in reference])
    else:
        check("txt (tsv)", read_delimited(Path(f"{stem}.txt"), delimiter="\t", quoting=csv.QUOTE_NONE), expected)
        check("xlsx (single table file)", read_sheet(Path(f"{stem}.xlsx"), sheet_name), expected)
    return reference


def verify_sqlite(path, tables):
    print("\n== sqlite")
    connection = sqlite3.connect(f"{path.as_uri()}?mode=ro", uri=True)
    check("integrity_check", connection.execute("PRAGMA integrity_check").fetchall(), [("ok",)])
    check("foreign_key_check", connection.execute("PRAGMA foreign_key_check").fetchall(), [])
    for name, rows in tables.items():
        cursor = connection.execute(f"SELECT * FROM {name} ORDER BY rowid")
        columns = [item[0] for item in cursor.description]
        actual = [dict(zip(columns, (str(value) for value in row))) for row in cursor]
        expected = [
            {snake(key): str(int(value)) if isinstance(value, bool) else text(value) for key, value in row.items()}
            for row in rows
        ]
        check(name, actual, expected)
    connection.close()


def verify_tree(data):
    print("\n== tree")
    tree = json.loads((DIST / "thai-postal-codes.tree.json").read_text(encoding="utf-8"))
    check("minified tree is identical", json.loads((DIST / "thai-postal-codes.tree.min.json").read_text(encoding="utf-8")), tree)
    leaves = [
        (province["id"], district["id"], subdistrict["id"], code)
        for province in tree
        for district in province["districts"]
        for subdistrict in district["subdistricts"]
        for code in subdistrict["postalCodes"]
    ]
    expected = [(row["provinceId"], row["districtId"], row["tambonId"], row["postalCode"]) for row in data]
    check("tree covers every record", sorted(leaves), sorted(expected))


def main():
    records = verify_table(DIST / "thai-postal-codes", "records", DIST / "thai-postal-codes.xlsx", "records")
    tables = {"thai_postal_codes": records}
    for name in RELATIONAL:
        stem = DIST / "relational" / name
        sheet = name.replace("-", "_")
        tables[sheet] = verify_table(stem, name, DIST / "thai-postal-codes.xlsx", sheet)
    verify_sqlite(DIST / "thai-postal-codes.sqlite", tables)
    verify_tree(records)

    print(f"\n{'FAILED: ' + ', '.join(failures) if failures else 'All formats agree.'}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
