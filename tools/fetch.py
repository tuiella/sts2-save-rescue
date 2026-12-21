"""List, download and unpack profile uploads.

  python fetch.py <base-url> list
  python fetch.py <base-url> get <ID>      -> unpacks into received/<ID>/
  python fetch.py <base-url> delete <ID>
"""
import gzip, json, os, re, struct, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
cfg = open(os.path.join(HERE, "wrangler.jsonc"), encoding="utf-8").read()
ADMIN = re.search(r'"ADMIN_KEY":\s*"([^"]+)"', cfg).group(1)


def call(base, path, method="GET", data=None, headers=None):
    sep = "&" if "?" in path else "?"
    req = urllib.request.Request(base.rstrip("/") + path + sep + "a=" + ADMIN, method=method, data=data,
                                 headers={"user-agent": "profile-drop-fetch", **(headers or {})})
    return urllib.request.urlopen(req, timeout=120).read()


def unpack(blob, out):
    data = gzip.decompress(blob)
    assert data[:4] == b"PDR1", "unexpected format"
    pos, n = 4, 0
    root = os.path.abspath(out)
    while pos < len(data):
        plen, mtime, size = struct.unpack_from("<IdI", data, pos)
        pos += 16
        rel = data[pos:pos + plen].decode("utf-8")
        pos += plen
        body = data[pos:pos + size]
        pos += size
        # Uploaded names are untrusted: keep every file strictly inside the output folder.
        parts = [p for p in re.split(r"[\\/]+", rel) if p not in ("", ".", "..")]
        parts = [re.sub(r'[<>:"|?*\x00-\x1f]', "_", p) for p in parts]
        dest = os.path.abspath(os.path.join(root, *parts))
        if not dest.startswith(root + os.sep):
            continue
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, "wb") as f:
            f.write(body)
        os.utime(dest, (mtime / 1000, mtime / 1000))
        n += 1
    return n


if __name__ == "__main__":
    base, cmd = sys.argv[1], sys.argv[2]
    if cmd == "list":
        for row in json.loads(call(base, "/admin/list")):
            print(row)
    elif cmd == "get":
        uid = sys.argv[3]
        out = os.path.join(HERE, "received", re.sub(r"[^0-9A-Za-z]", "", uid))
        ids = [r["id"] for r in json.loads(call(base, "/admin/list")) if r["id"] == uid or r["id"].startswith(uid + "-")]
        print(sum(unpack(call(base, "/admin/get?id=" + i), out) for i in ids), "files from", len(ids), "part(s) ->", out)
        try:
            info = call(base, "/admin/info?id=" + uid).decode("utf-8")
            os.makedirs(out, exist_ok=True)
            open(os.path.join(out, "answers.json"), "w", encoding="utf-8").write(info)
            for k, v in json.loads(info)["answers"].items():
                print("  ", k, ":", v)
        except Exception:
            print("   (no answers on file)")
    elif cmd == "delete":
        print(call(base, "/admin/delete?id=" + sys.argv[3], "POST").decode())
    elif cmd == "dl-put":  # dl-put <CODE or new> <beta|release> <zip> [note]
        import secrets, urllib.parse
        code = sys.argv[3]
        if code == "new":
            code = "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(12))
        variant, path = sys.argv[4], sys.argv[5]
        note = urllib.parse.quote(sys.argv[6]) if len(sys.argv) > 6 else ""
        call(base, "/admin/dl-put?code=" + code + ":" + variant + "&name=sts2-recovery-" + variant + ".zip", "POST",
             open(path, "rb").read(), {"x-note": note, "content-type": "application/zip"})
        print(code)
    elif cmd == "dl-list":
        for row in json.loads(call(base, "/admin/dl-list")):
            print(row)
    elif cmd == "dl-delete":
        print(call(base, "/admin/dl-delete?code=" + sys.argv[3], "POST").decode())
