# -*- coding: utf-8 -*-
"""
카탈로그 추가 도구 (태광베어링 THK 카탈로그 앱)

  타사·추가 카탈로그를 data.js(THK 본체)와 따로 'ext/<key>.js' 묶음으로 만든다.
  앱은 첫 화면을 띄운 뒤 뒤에서 이 묶음들을 받아 검색·형번 색인·카탈로그 목록에 합친다.

  추가/교체:
    python3 tools/catpack.py add --key hiwin --pdf "HIWIN LM.pdf" --cat "HIWIN 리니어가이드 카탈로그" \
        --short "HIWIN LM가이드" [--pages 1-300] [--label "p.{n}" | --offset -1] [--ocr auto|yes|no] [--crumb "HIWIN LM가이드"]
      · 같은 --key로 다시 실행하면 그 카탈로그만 새 판으로 바뀐다(예전 그림·PDF는 지움)
      · 하나의 묶음(key)에 카탈로그 여러 개: --append (이미 있는 key 뒤에 붙임)
  목록:   python3 tools/catpack.py list
  빼기:   python3 tools/catpack.py remove --key hiwin
  data.js 안의 카탈로그를 묶음으로 옮기기(한 번): python3 tools/catpack.py move --key smk --short "삼익정공 볼부쉬"

  필요: poppler-utils(pdftotext·pdftoppm), qpdf, tesseract(eng+kor, 스캔본일 때), Pillow
"""
import argparse, glob, json, os, re, shutil, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXT = os.path.join(ROOT, "ext")
PG = os.path.join(ROOT, "pg")
CAT = os.path.join(ROOT, "catalog")
HEAD = "/* © 2026 태광베어링 · 카탈로그 묶음 · 무단 복제·배포·자동 수집 금지 */\n"
MODEL_RE = re.compile(r"^\W{0,3}([A-Z]{2,6})\s?(\d{1,3})(?=[A-Z0-9\s\-/]|$)")


def _load_js(path, var):
    s = open(path, encoding="utf-8").read()
    i = s.index("=", s.index(var)) + 1
    return json.loads(s[i:].strip().rstrip(";"))


def _save_pack(key, pack):
    os.makedirs(EXT, exist_ok=True)
    js = HEAD + "window.THK_EXT=window.THK_EXT||{};window.THK_EXT[" + json.dumps(key) + "]=" + \
        json.dumps(pack, ensure_ascii=False, separators=(",", ":")) + ";\n"
    open(os.path.join(EXT, key + ".js"), "w", encoding="utf-8").write(js)


def _load_pack(key):
    p = os.path.join(EXT, key + ".js")
    if not os.path.exists(p):
        return None
    s = open(p, encoding="utf-8").read()
    i = s.index("]=", s.index("window.THK_EXT[")) + 2
    return json.loads(s[i:].strip().rstrip(";"))


def _list():
    p = os.path.join(EXT, "list.js")
    if not os.path.exists(p):
        return []
    return _load_js(p, "THK_EXT_LIST")


def _save_list(lst):
    os.makedirs(EXT, exist_ok=True)
    open(os.path.join(EXT, "list.js"), "w", encoding="utf-8").write(
        HEAD + "window.THK_EXT_LIST=" + json.dumps(lst, ensure_ascii=False) + ";\n")


def _refresh_list():
    lst = []
    for f in sorted(glob.glob(os.path.join(EXT, "*.js"))):
        k = os.path.basename(f)[:-3]
        if k == "list":
            continue
        pk = _load_pack(k)
        lst.append({"key": k, "short": pk["short"], "pages": len(pk["pages"]), "files": pk["files"]})
    _save_list(lst)
    return lst


def _sprite_used():
    used = set()
    for f in glob.glob(os.path.join(PG, "w*.webp")):
        m = re.match(r"w(\d+)\.webp$", os.path.basename(f))
        if m:
            used.add(int(m.group(1)))
    return used


def _next_sprite():
    u = _sprite_used()
    return (max(u) + 1) if u else 0


def _sprite_name(i):
    return os.path.join(PG, f"w{i:02d}.webp")


def _models_from_text(pages, base=0):
    models = {}
    for pi, pg in enumerate(pages):
        for line in pg["t"].split("\n"):
            m = MODEL_RE.match(line)
            if not m or not re.search(r"\d.*\d", line[m.end():]):
                continue
            keys = {m.group(1) + m.group(2), m.group(1) + str(int(m.group(2)))}
            for k in keys:
                e = [base + pi, line.strip()[:160]]
                lst = models.setdefault(k, [])
                if e not in lst:
                    lst.append(e)
    # 한두 번만 나온 영문 머리는 잡음일 가능성이 커서 뺀다
    pref = {}
    for k in models:
        p = re.match(r"[A-Z]+", k).group(0)
        pref[p] = pref.get(p, 0) + len(models[k])
    return {k: v for k, v in models.items() if pref[re.match(r"[A-Z]+", k).group(0)] >= 3}


def _clean(t):
    out = []
    for l in t.split("\n"):
        l = re.sub(r"\s{3,}", "  ", l).strip()
        if len(re.sub(r"[^A-Za-z0-9가-힣]", "", l)) < 2:
            continue
        out.append(l)
    return "\n".join(out)


def cmd_add(a):
    from PIL import Image
    src = os.path.abspath(a.pdf)
    tmp = tempfile.mkdtemp(prefix="catpack_")
    fname = (a.file or a.cat) .replace("/", "·") + ".pdf"
    out_pdf = os.path.join(CAT, fname)
    os.makedirs(CAT, exist_ok=True)
    if a.pages:
        subprocess.run(["qpdf", src, "--pages", src, a.pages, "--", out_pdf], check=True)
    else:
        shutil.copyfile(src, out_pdf)
    n = int(re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", out_pdf], capture_output=True, text=True).stdout).group(1))
    # 그림
    subprocess.run(["pdftoppm", "-r", "110", "-jpeg", "-jpegopt", "quality=88", out_pdf, os.path.join(tmp, "p")], check=True)
    imgs = sorted(glob.glob(os.path.join(tmp, "p-*.jpg")), key=lambda f: int(re.search(r"-(\d+)\.jpg$", f).group(1)))
    # 글자 (없으면 OCR)
    def one(k):
        t = subprocess.run(["pdftotext", "-f", str(k), "-l", str(k), "-layout", out_pdf, "-"], capture_output=True, text=True).stdout
        need = a.ocr == "yes" or (a.ocr == "auto" and len(re.sub(r"\s", "", t)) < 80)
        if need:
            png = os.path.join(tmp, f"o{k}")
            subprocess.run(["pdftoppm", "-r", "250", "-gray", "-png", "-f", str(k), "-l", str(k), "-singlefile", out_pdf, png], check=True)
            subprocess.run(["tesseract", png + ".png", png, "-l", "eng+kor", "--psm", "4"], capture_output=True)
            t = open(png + ".txt", encoding="utf-8", errors="ignore").read() if os.path.exists(png + ".txt") else ""
            for x in (png + ".png", png + ".txt"):
                if os.path.exists(x):
                    os.remove(x)
        return _clean(t), need
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max(1, os.cpu_count() or 2)) as ex:
        res = list(ex.map(one, range(1, n + 1)))
    texts = [r[0] for r in res]
    ocr_flags = [r[1] for r in res]
    # 기존 묶음 (교체/덧붙이기)
    pack = _load_pack(a.key)
    old_sprites = set()
    if pack and not a.append:
        for p in pack["pages"]:
            old_sprites.add(p["im"][0])
        for f in pack["files"]:
            if f != fname and os.path.exists(os.path.join(CAT, f)):
                os.remove(os.path.join(CAT, f))
        pack = None
    if pack is None:
        pack = {"cats": [], "short": [], "files": [], "pages": [], "models": {}}
    ci, fi = len(pack["cats"]), len(pack["files"])
    pack["cats"].append(a.cat)
    pack["short"].append(a.short)
    pack["files"].append(fname)
    # 쪽 그림 스프라이트 (칸 1241×1241, 가로 5 × 세로 4)
    cell, C, R = 1241, 5, 4
    nxt = _next_sprite()
    pages = []
    for si in range(0, len(imgs), C * R):
        grp = imgs[si:si + C * R]
        idx = nxt + si // (C * R)
        rows = (len(grp) + C - 1) // C
        S = Image.new("RGB", (cell * C, cell * rows), "white")
        for j, f in enumerate(grp):
            im = Image.open(f).convert("RGB")
            w, h = im.size
            nw, nh = (1241, round(1241 * h / w)) if w > h else (round(1241 * w / h), 1241)
            if w <= h:   # 세로 쪽은 기존 THK 쪽과 같은 875 폭
                nw, nh = 875, round(875 * h / w)
                if nh > 1241:
                    nh = 1241; nw = round(1241 * w / h)
            im = im.resize((nw, nh), Image.LANCZOS)
            x, y = (j % C) * cell, (j // C) * cell
            S.paste(im, (x, y))
            k = si + j + 1
            lab = a.label.format(n=k, m=k + a.offset) if a.label else f"p.{k + a.offset}"
            pg = {"c": ci, "f": fi, "p": k, "l": lab, "k": a.crumb or a.short, "t": texts[k - 1],
                  "im": [idx, y, nw, nh, cell * rows, x, cell * C]}
            if ocr_flags[k - 1]:
                pg["o"] = 1
            pages.append(pg)
        S.save(_sprite_name(idx), "WEBP", quality=72, method=4)
    base = len(pack["pages"])
    pack["pages"].extend(pages)
    for k, v in _models_from_text(pages, base).items():
        pack["models"].setdefault(k, []).extend(v)
    for i in old_sprites:
        if os.path.exists(_sprite_name(i)):
            os.remove(_sprite_name(i))
    _save_pack(a.key, pack)
    lst = _refresh_list()
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"[{a.key}] {a.short}: {len(pages)}쪽 (OCR {sum(ocr_flags)}쪽), 형번 키 {len(pack['models'])}개 → ext/{a.key}.js")
    print("묶음 목록:", ", ".join(f"{x['key']}({x['pages']}쪽)" for x in lst))


def cmd_list(a):
    for x in _refresh_list():
        print(x["key"], x["pages"], "쪽", " / ".join(x["short"]))


def cmd_remove(a):
    pack = _load_pack(a.key)
    if not pack:
        sys.exit(f"{a.key} 묶음이 없습니다")
    for p in pack["pages"]:
        if os.path.exists(_sprite_name(p["im"][0])):
            os.remove(_sprite_name(p["im"][0]))
    for f in pack["files"]:
        if os.path.exists(os.path.join(CAT, f)):
            os.remove(os.path.join(CAT, f))
    os.remove(os.path.join(EXT, a.key + ".js"))
    _refresh_list()
    print("뺐습니다:", a.key)


def cmd_move(a):
    """data.js 안에 들어 있던 카탈로그(short 이름)들을 ext/<key>.js 로 옮긴다"""
    path = os.path.join(ROOT, "data.js")
    raw = open(path, encoding="utf-8").read()
    i = raw.index("=", raw.index("window.")) + 1
    D = json.loads(raw[i:].strip().rstrip(";"))
    shorts = a.short
    cids = [ci for ci, s in enumerate(D["short"]) if s in shorts]
    if not cids:
        sys.exit("그런 카탈로그가 data.js에 없습니다")
    pack = _load_pack(a.key) or {"cats": [], "short": [], "files": [], "pages": [], "models": {}}
    cmap, fmap, pmap = {}, {}, {}
    for ci in cids:
        cmap[ci] = len(pack["cats"]); pack["cats"].append(D["cats"][ci]); pack["short"].append(D["short"][ci])
    for pi, p in enumerate(D["pages"]):
        if p["c"] in cmap:
            if p["f"] not in fmap:
                fmap[p["f"]] = len(pack["files"]); pack["files"].append(D["files"][p["f"]])
            q = dict(p); q["c"] = cmap[p["c"]]; q["f"] = fmap[p["f"]]
            pmap[pi] = len(pack["pages"]); pack["pages"].append(q)
    # data.js 에서 빼고 번호 다시 매기기
    keep_c = [ci for ci in range(len(D["cats"])) if ci not in cmap]
    used_f = sorted({p["f"] for pi, p in enumerate(D["pages"]) if pi not in pmap})
    nc = {ci: k for k, ci in enumerate(keep_c)}
    nf = {fi: k for k, fi in enumerate(used_f)}
    newpages, npm = [], {}
    for pi, p in enumerate(D["pages"]):
        if pi in pmap:
            continue
        q = dict(p); q["c"] = nc[p["c"]]; q["f"] = nf[p["f"]]
        if "pr" in q and q["pr"] is not None:
            q["pr"] = q["pr"]   # 고침은 아래에서
        npm[pi] = len(newpages); newpages.append(q)
    for q in newpages:
        if q.get("pr") is not None:
            q["pr"] = npm.get(q["pr"])
    models = {}
    for k, lst in D["models"].items():
        for pi, line in lst:
            if pi in pmap:
                pack["models"].setdefault(k, []).append([pmap[pi], line])
            else:
                models.setdefault(k, []).append([npm[pi], line])
    D["cats"] = [D["cats"][ci] for ci in keep_c]
    D["short"] = [D["short"][ci] for ci in keep_c]
    D["files"] = [D["files"][fi] for fi in used_f]
    D["pages"] = newpages
    D["models"] = models
    open(path, "w", encoding="utf-8").write(raw[:i] + json.dumps(D, ensure_ascii=False, separators=(",", ":")) + ";\n")
    _save_pack(a.key, pack)
    _refresh_list()
    print(f"옮김: {', '.join(shorts)} → ext/{a.key}.js ({len(pack['pages'])}쪽). data.js {len(D['pages'])}쪽")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("add")
    p.add_argument("--key", required=True); p.add_argument("--pdf", required=True)
    p.add_argument("--cat", required=True); p.add_argument("--short", required=True)
    p.add_argument("--file"); p.add_argument("--pages"); p.add_argument("--label")
    p.add_argument("--offset", type=int, default=0); p.add_argument("--ocr", default="auto", choices=["auto", "yes", "no"])
    p.add_argument("--crumb"); p.add_argument("--append", action="store_true")
    sp.add_parser("list")
    p = sp.add_parser("remove"); p.add_argument("--key", required=True)
    p = sp.add_parser("move"); p.add_argument("--key", required=True); p.add_argument("--short", nargs="+", required=True)
    a = ap.parse_args()
    {"add": cmd_add, "list": cmd_list, "remove": cmd_remove, "move": cmd_move}[a.cmd](a)
