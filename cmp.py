"""مقارنة نماذج القراءة على صفحات مختارة قبل قراءة كل الكتب."""
import io, os, re, json, subprocess, tempfile, time
from PIL import Image
import ocr

PAGES = {"nahj_subhi": [100, 60, 200, 300], "barzakh": [40], "sulaym": [100]}
KEYS = "اجعل شرائف صلواتك بركاتك محمد الخاتم الفاتح المعلن الدافع الاباطيل صولات قائما مرضاتك واعيا لوحيك حافظا القابس الطريق القلوب الفتن الاحكام امينك المخزون وشهيدك ورسولك اللهم فضلك البانين منزلته الشهادة منطق النعمة".split()

def nz(s):
    return re.sub("[\u064b-\u065f\u0670\u0640]", "", s).translate(str.maketrans("ٱأإآ", "اااا"))

os.makedirs("models", exist_ok=True)
for name, path in [("best_ara", "tessdata_best/main/ara"), ("best_script", "tessdata_best/main/script/Arabic")]:
    open("models/%s.traineddata" % name, "wb").write(ocr.fetch("https://raw.githubusercontent.com/tesseract-ocr/%s.traineddata" % path))
MODELS = {"fast": ["-l", "ara"], "best_ara": ["--tessdata-dir", "models", "-l", "best_ara"], "best_script": ["--tessdata-dir", "models", "-l", "best_script"]}
VARIANTS = {"plain": lambda g: g, "x2thr": lambda g: g.resize((g.width * 2, g.height * 2), Image.LANCZOS).point(lambda p: 255 if p > 160 else 0)}

vols = {}
for v in ocr.volumes():
    vols.setdefault(v[0], v)
out = []
os.makedirs("out", exist_ok=True)
for bid, idxs in PAGES.items():
    _, vid, base, parts, _ = vols[bid]
    images = []
    for p in parts:
        raw, off = ocr.fetch(base + p["f"]), 0
        for size in p["sizes"]:
            images.append(raw[off:off + size]); off += size
    for i in idxs:
        g = Image.open(io.BytesIO(images[i])).convert("L")
        for vn, f in VARIANTS.items():
            f(g).save("t.png")
            for mn, args in MODELS.items():
                t = time.time()
                r = subprocess.run(["tesseract", "t.png", "-", *args, "-c", "tessedit_create_tsv=1"], capture_output=True, text=True).stdout
                ws = [x.split("\t") for x in r.split("\n")[1:]]
                ws = [x for x in ws if len(x) > 11 and x[0] == "5" and x[11].strip()]
                text = " ".join(x[11] for x in ws)
                rec = {"book": bid, "page": i, "model": mn, "variant": vn, "conf": round(sum(float(x[10]) for x in ws) / max(1, len(ws)), 1), "sec": round(time.time() - t, 1), "text": text}
                if bid == "nahj_subhi" and i == 100:
                    rec["keys"] = sum(k in nz(text) for k in KEYS)
                out.append(rec)
json.dump(out, open("out/compare.json", "w"), ensure_ascii=False)
