#!/usr/bin/env python3
"""
CodeArena Problem Bank Offline Validator
Validates Stage 20 and Stage 21 JSON problem banks without touching any database:
  - Schema & required field completeness
  - Duplicate slug, title, and normalized statement detection (including V3 seed SQL)
  - Source attribution & provenance integrity checks (rejects fabricated company claims)
  - Sample/hidden test-case count enforcement
  - Structural checks for practical HTML/CSS frontend exercises
  - Optional local compilation & execution of reference solutions via gcc/g++/javac/java/python/node

Usage:
  python scripts/validate-problem-bank.py
  python scripts/validate-problem-bank.py --run-solutions --pack stage21
  python scripts/validate-problem-bank.py --run-solutions --pack all --json-report report.json
"""

import argparse
import concurrent.futures
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROBLEMS_DIR = ROOT / "backend" / "src" / "main" / "resources" / "content" / "problems"
STAGE21_DIR = PROBLEMS_DIR / "stage21"
V3_SQL = ROOT / "backend" / "src" / "main" / "resources" / "db" / "migration" / "V3__seed_initial_problems.sql"
V12_SQL = ROOT / "backend" / "src" / "main" / "resources" / "db" / "migration" / "V12__seed_topics_and_mcqs.sql"

SLUG_RE = re.compile(r"^[a-z0-9-]+$")
VALID_DIFFICULTIES = {"EASY", "MEDIUM", "HARD"}
VALID_PROVENANCE = {
    "VERIFIED_PYQ",
    "BEU_PYQ_INSPIRED",
    "BEU_SYLLABUS_PRACTICE",
    "GATE_CONCEPT_PRACTICE",
    "GATE_ADAPTED_PRACTICE",
    "INTERVIEW_PATTERN",
    "ORIGINAL_INTERVIEW_PRACTICE",
}
VALID_COMPANY_STATUS = {
    "NONE",
    "COMMON_PATTERN",
    "ORIGINAL_STYLE",
    "VERIFIED_REPORTED",
}
VALID_LANGS = {"c", "cpp", "java", "python", "javascript", "html", "css"}
SUBJECT_MINIMUMS = {
    "c": 35,
    "cpp": 35,
    "java": 35,
    "python": 30,
    "dsa": 65,
    "javascript": 25,
    "dbms": 25,
    "html": 15,
    "css": 15,
    "os": 10,
    "computer-networks": 10,
}


def load_v3_slugs_and_titles():
    slugs, titles = set(), set()
    if not V3_SQL.exists():
        return slugs, titles
    text = V3_SQL.read_text(encoding="utf-8")
    for m in re.finditer(r"WHERE slug = '([^']+)'\),\s*'([^']+)',\s*'([^']+)'", text):
        slugs.add(m.group(2).strip().lower())
        titles.add(normalize_text(m.group(3)))
    return slugs, titles


def load_v12_topics():
    """Returns dict[subjectSlug, set[topicSlug]]."""
    topics = defaultdict(set)
    if not V12_SQL.exists():
        return topics
    text = V12_SQL.read_text(encoding="utf-8")
    for m in re.finditer(r"WHERE s\.slug = '([^']+)' AND NOT EXISTS \(SELECT 1 FROM topics t WHERE t\.subject_id = s\.id AND t\.slug = '([^']+)'\)", text):
        topics[m.group(1)].add(m.group(2))
    return topics


def normalize_text(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]", " ", (s or "").lower())).strip()


def normalize_output(s: str) -> str:
    lines = [ln.rstrip() for ln in (s or "").replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    while lines and lines[-1] == "":
        lines.pop()
    return "\n".join(lines)


def load_pack_files(pack: str):
    files = []
    if pack in ("stage20", "all"):
        files += [("stage20", Path(p)) for p in sorted(glob.glob(str(PROBLEMS_DIR / "*.json")))]
    if pack in ("stage21", "all"):
        files += [("stage21", Path(p)) for p in sorted(glob.glob(str(STAGE21_DIR / "*.json")))]
    return files


def validate_html_css_practical(prob):
    issues = []
    slug = prob.get("slug", "")
    subj = prob.get("subjectSlug", "")
    sol = (prob.get("referenceSolution") or "") or (prob.get("referenceSolutions") or {}).get(subj, "")
    if prob.get("challengeType") != "PRACTICAL_FRONTEND":
        issues.append(f"{slug}: HTML/CSS problem must have challengeType=PRACTICAL_FRONTEND")
    if "stdin/stdout" not in (prob.get("inputFormat") or "").lower() and "not applicable" not in (prob.get("inputFormat") or "").lower():
        issues.append(f"{slug}: HTML/CSS inputFormat must clearly state non-stdin/stdout practical format")
    if subj == "html":
        if "<" not in sol or ">" not in sol:
            issues.append(f"{slug}: HTML reference solution missing markup tags")
        if "onclick=" in sol.lower() or "javascript:" in sol.lower():
            issues.append(f"{slug}: HTML reference solution contains forbidden inline event handler")
    elif subj == "css":
        if "{" not in sol or "}" not in sol or ":" not in sol:
            issues.append(f"{slug}: CSS reference solution missing rule declarations")
    return issues


def run_single_language(slug, lang, code, test_cases, timeout_s=5):
    """Compiles (if needed) and runs one reference solution against all test cases."""
    if not code or not code.strip():
        return {"slug": slug, "lang": lang, "ok": False, "error": "empty reference code", "passed": 0, "total": len(test_cases)}
    tmpdir = Path(tempfile.mkdtemp(prefix=f"ca_{lang}_"))
    try:
        run_cmd = None
        if lang == "python":
            src = tmpdir / "sol.py"
            src.write_text(code, encoding="utf-8")
            run_cmd = [sys.executable, str(src)]
        elif lang == "javascript":
            src = tmpdir / "sol.js"
            src.write_text(code, encoding="utf-8")
            run_cmd = ["node", str(src)]
        elif lang == "c":
            src = tmpdir / "sol.c"
            exe = tmpdir / ("sol.exe" if os.name == "nt" else "sol")
            src.write_text(code, encoding="utf-8")
            comp = subprocess.run(
                ["gcc", "-O2", "-std=c11", str(src), "-lm", "-o", str(exe)],
                capture_output=True, text=True, timeout=15
            )
            if comp.returncode != 0:
                return {"slug": slug, "lang": lang, "ok": False, "error": f"compile: {comp.stderr.strip()[:400]}", "passed": 0, "total": len(test_cases)}
            run_cmd = [str(exe)]
        elif lang == "cpp":
            src = tmpdir / "sol.cpp"
            exe = tmpdir / ("sol.exe" if os.name == "nt" else "sol")
            src.write_text(code, encoding="utf-8")
            comp = subprocess.run(
                ["g++", "-O2", "-std=c++14", str(src), "-o", str(exe)],
                capture_output=True, text=True, timeout=15
            )
            if comp.returncode != 0:
                return {"slug": slug, "lang": lang, "ok": False, "error": f"compile: {comp.stderr.strip()[:400]}", "passed": 0, "total": len(test_cases)}
            run_cmd = [str(exe)]
        elif lang == "java":
            src = tmpdir / "Main.java"
            src.write_text(code, encoding="utf-8")
            comp = subprocess.run(
                ["javac", "--release", "21", str(src)],
                capture_output=True, text=True, timeout=20
            )
            if comp.returncode != 0:
                return {"slug": slug, "lang": lang, "ok": False, "error": f"compile: {comp.stderr.strip()[:400]}", "passed": 0, "total": len(test_cases)}
            run_cmd = ["java", "-cp", str(tmpdir), "Main"]
        else:
            return {"slug": slug, "lang": lang, "ok": False, "error": f"unsupported lang {lang}", "passed": 0, "total": len(test_cases)}

        passed = 0
        for idx, tc in enumerate(test_cases):
            inp = tc.get("inputData", "")
            if inp and not inp.endswith("\n"):
                inp += "\n"
            expected = normalize_output(tc.get("expectedOutput", ""))
            proc = subprocess.run(
                run_cmd, input=inp, capture_output=True, text=True,
                timeout=timeout_s, encoding="utf-8", errors="replace"
            )
            if proc.returncode != 0:
                return {
                    "slug": slug, "lang": lang, "ok": False,
                    "error": f"case {idx + 1} runtime error (rc={proc.returncode}): {proc.stderr.strip()[:250]}",
                    "passed": passed, "total": len(test_cases)
                }
            actual = normalize_output(proc.stdout)
            if actual != expected:
                return {
                    "slug": slug, "lang": lang, "ok": False,
                    "error": f"case {idx + 1} mismatch: expected={expected[:120]!r} actual={actual[:120]!r}",
                    "passed": passed, "total": len(test_cases)
                }
            passed += 1
        return {"slug": slug, "lang": lang, "ok": True, "error": None, "passed": passed, "total": len(test_cases)}
    except subprocess.TimeoutExpired:
        return {"slug": slug, "lang": lang, "ok": False, "error": f"timeout>{timeout_s}s", "passed": 0, "total": len(test_cases)}
    except Exception as exc:
        return {"slug": slug, "lang": lang, "ok": False, "error": str(exc), "passed": 0, "total": len(test_cases)}
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pack", choices=["stage20", "stage21", "all"], default="all")
    ap.add_argument("--run-solutions", action="store_true")
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--json-report", type=str, default="")
    args = ap.parse_args()

    v3_slugs, v3_titles = load_v3_slugs_and_titles()
    v12_topics = load_v12_topics()
    files = load_pack_files(args.pack)
    if not files:
        print("No problem pack files found.", file=sys.stderr)
        sys.exit(2)

    all_slugs = set(v3_slugs)
    all_titles = set(v3_titles)
    all_statements = set()
    stable_keys = set()

    errors = []
    warnings = []
    by_subject = Counter()
    by_pack = Counter()
    by_diff = Counter()
    by_prep = Counter()
    by_type = Counter()
    by_prov = Counter()
    total_test_cases = 0
    exec_jobs = []
    practical_checked = 0

    for pack_name, path in files:
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, list):
            errors.append(f"{path.name}: root must be a JSON array")
            continue
        for p in data:
            slug = (p.get("slug") or "").strip().lower()
            title = (p.get("title") or "").strip()
            subj = (p.get("subjectSlug") or "").strip().lower()
            diff = (p.get("difficulty") or "").strip().upper()
            stmt = (p.get("statement") or "").strip()
            tcs = p.get("testCases") or []
            ctype = p.get("challengeType") or "CODING"

            by_pack[pack_name] += 1
            by_subject[subj] += 1
            by_diff[diff] += 1
            by_type[ctype] += 1
            for cat in p.get("prepCategories") or []:
                by_prep[cat] += 1
            total_test_cases += len(tcs)

            if not slug or not SLUG_RE.match(slug) or len(slug) > 120:
                errors.append(f"{pack_name}/{path.name}: invalid slug {slug!r}")
            elif slug in all_slugs:
                errors.append(f"{pack_name}: duplicate slug {slug!r}")
            all_slugs.add(slug)

            ntitle = normalize_text(title)
            if not ntitle:
                errors.append(f"{slug}: blank title")
            elif ntitle in all_titles:
                errors.append(f"{slug}: duplicate title {title!r}")
            all_titles.add(ntitle)

            nstmt = normalize_text(stmt)
            if len(nstmt) < 25:
                errors.append(f"{slug}: statement too short")
            elif nstmt in all_statements:
                errors.append(f"{slug}: duplicate normalized statement")
            all_statements.add(nstmt)

            if subj not in SUBJECT_MINIMUMS:
                errors.append(f"{slug}: unknown subjectSlug {subj!r}")
            if diff not in VALID_DIFFICULTIES:
                errors.append(f"{slug}: invalid difficulty {diff!r}")
            topic_slug = p.get("topicSlug")
            if topic_slug and v12_topics and topic_slug not in v12_topics.get(subj, set()):
                warnings.append(f"{slug}: topicSlug {topic_slug!r} not in V12 seeded topics for {subj}")

            samples = [tc for tc in tcs if tc.get("sample")]
            hidden = [tc for tc in tcs if not tc.get("sample")]
            if not tcs:
                errors.append(f"{slug}: missing testCases")

            if pack_name == "stage21":
                skey = (p.get("stableKey") or "").strip()
                if not skey:
                    errors.append(f"{slug}: missing stableKey")
                elif skey in stable_keys:
                    errors.append(f"{slug}: duplicate stableKey {skey!r}")
                stable_keys.add(skey)

                for req in ("topicLabel", "subtopic", "constraintsText", "inputFormat", "outputFormat",
                            "sampleInput", "sampleOutput", "explanation", "provenanceType", "provenanceLabel",
                            "timeComplexity", "spaceComplexity", "approachSummary", "acceptedLanguages"):
                    val = p.get(req)
                    if val is None or (isinstance(val, str) and not val.strip()) or (isinstance(val, list) and not val):
                        errors.append(f"{slug}: missing required stage21 field {req!r}")

                prov = p.get("provenanceType")
                by_prov[prov] += 1
                if prov not in VALID_PROVENANCE:
                    errors.append(f"{slug}: invalid provenanceType {prov!r}")
                cstat = p.get("companyTagStatus")
                if cstat and cstat not in VALID_COMPANY_STATUS:
                    errors.append(f"{slug}: invalid companyTagStatus {cstat!r}")
                if cstat == "VERIFIED_REPORTED" and not p.get("sourceUrl"):
                    errors.append(f"{slug}: VERIFIED_REPORTED company tag requires sourceUrl")
                if p.get("companyTags") and cstat != "VERIFIED_REPORTED":
                    errors.append(f"{slug}: companyTags present without VERIFIED_REPORTED status")

                if not p.get("prepCategories"):
                    errors.append(f"{slug}: missing prepCategories")

                if ctype == "PRACTICAL_FRONTEND":
                    errors.extend(validate_html_css_practical(p))
                    practical_checked += 1
                else:
                    if len(samples) < 2:
                        errors.append(f"{slug}: stage21 executable requires >=2 sample cases, got {len(samples)}")
                    if len(hidden) < 5:
                        errors.append(f"{slug}: stage21 executable requires >=5 hidden cases, got {len(hidden)}")
                    sexp = p.get("sampleExplanations") or []
                    if len(sexp) < len(samples):
                        errors.append(f"{slug}: sampleExplanations count {len(sexp)} < samples {len(samples)}")
                    for tc in tcs:
                        if not (tc.get("expectedOutput") or "").strip():
                            errors.append(f"{slug}: blank expectedOutput in testCase {tc.get('orderIndex')}")

                    ref_map = p.get("referenceSolutions") or {}
                    if not ref_map and p.get("referenceSolution") and p.get("referenceLanguage"):
                        ref_map = {p["referenceLanguage"]: p["referenceSolution"]}
                    if not ref_map:
                        errors.append(f"{slug}: missing referenceSolutions")
                    for lang in p.get("acceptedLanguages") or []:
                        if lang not in VALID_LANGS:
                            errors.append(f"{slug}: invalid acceptedLanguage {lang!r}")
                    if args.run_solutions:
                        for lang, code in ref_map.items():
                            exec_jobs.append((pack_name, slug, lang, code, tcs))
            else:
                if ctype == "PRACTICAL_FRONTEND":
                    practical_checked += 1
                elif args.run_solutions and p.get("referenceSolution") and p.get("referenceLanguage"):
                    exec_jobs.append((pack_name, slug, p["referenceLanguage"], p["referenceSolution"], tcs))

    if args.pack == "all":
        for subj, minimum in SUBJECT_MINIMUMS.items():
            if by_subject[subj] < minimum:
                errors.append(f"Subject {subj!r} has {by_subject[subj]} problems, below minimum {minimum}")
        total_json = sum(by_subject.values())
        if total_json < 300:
            errors.append(f"Total JSON problems {total_json} < 300")

    exec_results = []
    exec_failures = []
    if args.run_solutions and exec_jobs:
        with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
            futs = [
                pool.submit(run_single_language, slug, lang, code, tcs)
                for (_, slug, lang, code, tcs) in exec_jobs
            ]
            meta = [(pack_name, slug, lang) for (pack_name, slug, lang, _, _) in exec_jobs]
            for (pack_name, slug, lang), fut in zip(meta, futs):
                res = fut.result()
                res["pack"] = pack_name
                exec_results.append(res)
                if not res["ok"]:
                    exec_failures.append(res)

    stage21_exec_failures = [r for r in exec_failures if r["pack"] == "stage21"]
    stage20_exec_failures = [r for r in exec_failures if r["pack"] == "stage20"]

    summary = {
        "pack": args.pack,
        "totalProblems": sum(by_pack.values()),
        "byPack": dict(by_pack),
        "bySubject": dict(sorted(by_subject.items())),
        "byDifficulty": dict(by_diff),
        "byChallengeType": dict(by_type),
        "byPrepCategory": dict(by_prep),
        "byStage21Provenance": dict(by_prov),
        "totalTestCases": total_test_cases,
        "practicalFrontendChecked": practical_checked,
        "schemaErrors": errors,
        "warningsCount": len(warnings),
        "solutionsExecuted": len(exec_results),
        "solutionsPassed": sum(1 for r in exec_results if r["ok"]),
        "stage21ExecutionFailures": stage21_exec_failures,
        "stage20ExecutionFailures": stage20_exec_failures,
    }

    print(json.dumps(summary, indent=2))
    if args.json_report:
        Path(args.json_report).write_text(json.dumps({**summary, "warnings": warnings[:100]}, indent=2), encoding="utf-8")

    if errors or stage21_exec_failures:
        sys.exit(1)


if __name__ == "__main__":
    main()
