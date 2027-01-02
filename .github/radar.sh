#!/usr/bin/env bash
# رادار يومي: يفحص فقط، ولا يغيّر شيئاً. يفشل إذا لقى مشكلة.
set -uo pipefail
fail=0
bad() { echo "::error::$1"; fail=1; }

# 1) أسرار مكشوفة (بأنماط معروفة) وملفات مفاتيح
pat='ghp_[A-Za-z0-9]{30}|github_pat_[A-Za-z0-9_]{30}|AIza[0-9A-Za-z_-]{35}|sk-(or-v1-)?[A-Za-z0-9]{32}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY'
hits=$(git grep -lIE -e "$pat" -- . ':!pdfjs' ':!*.pack'); rc=$?
[ "$rc" -gt 1 ] && bad "فحص الأسرار لم يعمل"
[ -n "$hits" ] && bad "يحتمل وجود سر مكشوف في: $hits"
keys=$(git ls-files | grep -Ei '\.(jks|keystore|pem|p12|key)$|(^|/)\.env' || true)
[ -n "$keys" ] && bad "ملف مفاتيح داخل المستودع: $keys"

# 2) حماية التطبيق وسلامة البيانات
grep -qF "script-src 'self' 'wasm-unsafe-eval';" index.html || bad "تغيّرت سياسة الحماية CSP في index.html"
node -e 'const fs=require("fs");process.exit(fs.readFileSync("data.js","utf8")==="window.DATA="+fs.readFileSync("data.json","utf8").replace(/\n$/,"")?0:1)' || bad "data.js لا يطابق data.json"

# 3) ثغرات جديدة في المكتبات (غير المعروفة)
npm install --package-lock-only --ignore-scripts --no-fund --no-audit >/dev/null || bad "تعذر تجهيز قائمة المكتبات"
npm audit --json > /tmp/audit.json || true
node -e '
const fs=require("fs");
const a=JSON.parse(fs.readFileSync("/tmp/audit.json","utf8"));
if(!a.vulnerabilities){console.log("::error::فحص المكتبات لم يعمل");process.exit(1)}
const known=new Set(fs.readFileSync(".github/audit-baseline.txt","utf8").match(/GHSA(-[0-9a-z]{4}){3}/g)||[]);
const fresh=new Set();
for(const v of Object.values(a.vulnerabilities)) for(const x of v.via){
  const id=x&&x.url&&(x.url.match(/GHSA(-[0-9a-z]{4}){3}/)||[])[0];
  if(id&&!known.has(id)) fresh.add(id+" "+x.severity+" "+x.name);
}
if(fresh.size){console.log("::error::ثغرات جديدة: "+[...fresh].join(" | "));process.exit(1)}
console.log("لا ثغرات جديدة");
' || fail=1

[ "$fail" = 0 ] && echo "الرادار: كل شيء سليم"
exit "$fail"
