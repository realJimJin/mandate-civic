"""Check published funding fields against GAO and USAspending without modifying the archive."""
import csv
import io
import json
import subprocess
import zipfile
from pathlib import Path

GAO = "https://www.gao.gov/assets/2026-07/GAO_Tracking_the_Funds_data_2022-2024_GAO-26-107944.zip"
API = "https://api.usaspending.gov/api/v2/awards/"


def fetch(url):
    return subprocess.check_output([
        "curl", "-fsS", "--max-time", "60", "--max-filesize", "12000000", url
    ])


def compare(record, fields):
    for key, value in fields.items():
        if record[key] != value:
            raise ValueError(f"{record['id']} {key} changed. Review the source before revising.")


archive = json.loads((Path(__file__).resolve().parents[1] / "data/awards.json").read_text())
with zipfile.ZipFile(io.BytesIO(fetch(GAO))) as report:
    with report.open("1. Overall data.csv") as raw:
        rows = list(csv.DictReader(io.TextIOWrapper(raw, encoding="utf-8-sig")))

for award in archive:
    row, = (r for r in rows if r["OV_GAO_ID"] == award["gao"])
    if "Representative Ayanna Pressley MA" not in row["Requesting Member Info"]:
        raise ValueError("Review requesters")
    compare(award, dict(agency=row["Agency"], purpose=row["Project/Recipient"],
                        appropriated=int(row["Amount"])))
    result = json.loads(fetch(API + award["id"] + "/"))
    compare(award, dict(id=result["generated_unique_award_id"],
                        agency=result["awarding_agency"]["toptier_agency"]["name"],
                        recipient=result["recipient"]["recipient_name"],
                        signed=result["date_signed"], obligation=result["total_obligation"],
                        outlay=result["total_outlay"]))
    print(award["gao"], award["id"], "matched. Review scope manually.", result["description"][:100])
