"""يقرأ صور صفحات الكتب (OCR) ليُبنى منها فهرس بحث. النص للبحث فقط ولا يُعرض للمستخدم.
استعمال: python ocr.py plan <عدد_الأقسام>  |  python ocr.py run <رقم_القسم> <عدد_الأقسام>"""
import json, os, sys, gzip, time, subprocess, tempfile, urllib.request
from concurrent.futures import ThreadPoolExecutor

MAIN = "https://raw.githubusercontent.com/ghsanhsyn893-arch/duas-app/main/"

def fetch(url):
    for i in range(5):
        try:
            with urllib.request.urlopen(url, timeout=300) as r:
                return r.read()
        except Exception as e:
            err = e
            time.sleep(5 * (i + 1))
    raise err

def volumes():
    d = json.loads(open(os.environ["DATA_JSON"]).read() if os.environ.get("DATA_JSON") else fetch(MAIN + "data.json"))
    only = [x.strip() for x in open("only.txt").read().split()] if os.path.exists("only.txt") else []
    out = []
    for b in d["books"]:
        for v in b.get("volumes", []):
            if only and b["id"] not in only:
                continue
            base = b.get("packBase") or MAIN
            out.append((b["id"], v["id"], base.rstrip("/") + "/", v["parts"], v["pages"]))
    return out

def shards(n):
    bins = [[] for _ in range(n)]
    load = [0] * n
    for v in sorted(volumes(), key=lambda v: (-v[4], v[0], v[1])):
        i = load.index(min(load))
        bins[i].append(v)
        load[i] += v[4]
    return bins

def enhance(g):
    """للصفحات المشكّلة والضعيفة: تكبير ثم أبيض وأسود بعتبة أوتسو."""
    u = g.resize((int(g.width * 2.5), int(g.height * 2.5)), 3)
    h = u.histogram()
    total, s_all = sum(h), sum(i * n for i, n in enumerate(h))
    w = s = 0
    best, cut = -1, 127
    for i in range(256):
        w += h[i]
        s += i * h[i]
        if w == 0 or w == total:
            continue
        v = w * (total - w) * (s / w - (s_all - s) / (total - w)) ** 2
        if v > best:
            best, cut = v, i
    return u.point(lambda p: 255 if p > cut else 0)

def page(path):
    r = subprocess.run(["tesseract", path, "-", "-l", "ara", "--psm", "3", "tsv"], capture_output=True, timeout=600)
    if r.returncode != 0:
        return None, -1
    lines, confs, key = [], [], None
    for row in r.stdout.decode("utf-8", "replace").split("\n")[1:]:
        c = row.split("\t")
        if len(c) < 12 or c[0] != "5" or not c[11].strip():
            continue
        k = (c[2], c[3], c[4])
        if k != key:
            lines.append([])
            key = k
        lines[-1].append(c[11].strip())
        confs.append(float(c[10]))
    return "\n".join(" ".join(l) for l in lines), round(sum(confs) / len(confs), 1) if confs else 0

def run(idx, n):
    from PIL import Image
    import io
    os.makedirs("out", exist_ok=True)
    failed = []
    for bid, vid, base, parts, pages in shards(n)[idx]:
        t = time.time()
        try:
            with tempfile.TemporaryDirectory() as tmp:
                files = []
                for p in parts:
                    raw = fetch(base + p["f"])
                    if len(raw) != sum(p["sizes"]):
                        raise ValueError("size mismatch " + p["f"])
                    off = 0
                    for size in p["sizes"]:
                        path = os.path.join(tmp, "%05d.png" % len(files))
                        g = Image.open(io.BytesIO(raw[off:off + size])).convert("L")
                        (enhance(g) if os.path.exists("enhance") else g).save(path)
                        files.append(path)
                        off += size
                if len(files) != pages:
                    raise ValueError("pages %d != %d" % (len(files), pages))
                with ThreadPoolExecutor(os.cpu_count()) as ex:
                    res = list(ex.map(page, files))
            bad = [i for i, r in enumerate(res) if r[0] is None]
            data = {"book": bid, "vol": vid, "pages": [r[0] or "" for r in res], "conf": [r[1] for r in res], "failed": bad}
            with gzip.open("out/%s__%s%s.json.gz" % (bid, vid, ".x" if os.path.exists("enhance") else ""), "wt", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
            good = [r[1] for r in res if r[1] > 0]
            print(bid, vid, pages, "صفحة", "ثقة", round(sum(good) / len(good), 1) if good else 0, "فشل", len(bad), int(time.time() - t), "ث", flush=True)
        except Exception as e:
            print("خطأ", bid, vid, e, flush=True)
            failed.append(bid + "__" + vid)
    json.dump(failed, open("out/failed_%s%d.json" % ("x" if os.path.exists("enhance") else "", idx), "w"))

if __name__ == "__main__":
    if sys.argv[1] == "plan":
        n = int(sys.argv[2])
        s = shards(n)
        print("matrix=" + json.dumps([i for i in range(n) if s[i]]))
    else:
        run(int(sys.argv[2]), int(sys.argv[3]))
