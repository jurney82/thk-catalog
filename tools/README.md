# 카탈로그 추가 도구 (catpack)

THK 본체(data.js)는 그대로 두고, 타사·추가 카탈로그는 `ext/<key>.js` 묶음으로 따로 둔다.
앱은 첫 화면을 띄운 다음 뒤에서 묶음을 받아 검색·형번 색인·카탈로그 목록에 합친다 (첫 화면 속도 그대로).
오실장(도구/카탈로그.py)도 `ext/list.js`를 보고 같은 묶음을 하루 한 번 받는다.

| key | 카탈로그 |
|---|---|
| smk | 삼익정공 리니어부싱(볼부쉬) |
| cpc | CPC 리니어가이드 · 미니어처 |
| hiwin | HIWIN 리니어 가이드웨이 |
| pmi | PMI 종합 |
| won | 원에스티 종합 |

## 추가·교체
    python3 tools/catpack.py add --key hiwin --pdf "HIWIN.pdf" --cat "HIWIN 리니어 가이드웨이 카탈로그" --short "HIWIN LM가이드" --file "HIWIN LM가이드 카탈로그"
- 같은 key로 다시 하면 새 판으로 교체(예전 그림·PDF 지움). 한 묶음에 카탈로그를 더 붙이려면 `--append`
- 쪽 이름: 기본 `p.{쪽}` · `--offset -1`(표지 빼기) · `--label "PDF {n}쪽"`
- 글자가 없는 쪽은 자동으로 OCR(eng+kor) → 앱에 '스캔본 OCR' 표시
- 필요: poppler-utils, poppler-data(한글 글꼴 표), qpdf, tesseract(+kor), Pillow

## 목록 · 빼기
    python3 tools/catpack.py list
    python3 tools/catpack.py remove --key hiwin

호환 대조(호환 찾기 표)는 회사마다 표 규칙이 달라 도구가 하지 않는다 — xref.js / bushxref.js 에 따로 넣는다.
고객사용 앱(tk-thk)은 별도 저장소라 이 묶음이 들어가지 않는다.
