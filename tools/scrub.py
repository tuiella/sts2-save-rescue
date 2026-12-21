"""Makes the copy of a received upload that may be kept after the recovery is confirmed.

  python -I scrub.py <received folder> <output parent folder>

Only the game's save files are copied (progress, preferences, the run in progress, the run history); logs, crash
reports, mod settings and Steam's own files are left out. Every Steam account number is replaced with a made-up one,
in file contents and in folder names alike, and the copy gets a random folder name instead of the recovery code.
The result is checked: if any original number is still there, nothing is kept.
"""
import os, re, secrets, shutil, sys

BASE = 76561197960265728                       # Steam's 64-bit account numbers start here
KEEP = re.compile(r"(^|/)saves/((progress|prefs|current_run)[^/]*|history/\d+\.run(\.backup)?)$")
ID64 = re.compile(r"7656119\d{10}")


def main(src, out_parent):
    src = os.path.abspath(src)
    files = []
    for d, _, names in os.walk(src):
        for n in names:
            rel = os.path.relpath(os.path.join(d, n), src).replace("\\", "/")
            if KEEP.search(rel):
                files.append(rel)
    if not files:
        sys.exit("no save files found")

    # Every account number seen anywhere, the folder's own first, gets the next made-up number.
    found = []
    def note(text):
        for m in ID64.findall(text):
            if m not in found:
                found.append(m)
    for rel in files:
        note(rel)
    texts = {}
    for rel in files:
        texts[rel] = open(os.path.join(src, rel), encoding="utf-8-sig", errors="replace").read()
        note(texts[rel])
    fake = {real: str(BASE + 1 + i) for i, real in enumerate(found)}
    short = {str(int(real) - BASE): str(1 + i) for i, real in enumerate(found)}   # the number Steam's own folders use

    def clean_text(t):
        return ID64.sub(lambda m: fake[m.group(0)], t)

    def clean_path(rel):
        parts = [fake.get(p, short.get(p, p)) for p in rel.split("/")]
        return "/".join(parts)

    dest = os.path.join(os.path.abspath(out_parent), secrets.token_hex(4))
    for rel in files:
        to = os.path.join(dest, clean_path(rel))
        os.makedirs(os.path.dirname(to), exist_ok=True)
        with open(to, "w", encoding="utf-8", newline="") as f:
            f.write(clean_text(texts[rel]))

    # Check what was written, names and contents, before calling it done.
    bad = []
    for d, _, names in os.walk(dest):
        for n in names:
            p = os.path.join(d, n)
            body = open(p, encoding="utf-8").read()
            rel = os.path.relpath(p, dest).replace("\\", "/")
            if any(real in body or real in rel for real in found) or any(re.search(r"(^|/)%s(/|$)" % s, rel) for s in short):
                bad.append(rel)
    if bad:
        shutil.rmtree(dest)
        sys.exit("an account number survived in %d file(s); nothing was kept" % len(bad))
    print("kept %d files, %d account number(s) replaced -> %s" % (len(files), len(found), dest))


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
