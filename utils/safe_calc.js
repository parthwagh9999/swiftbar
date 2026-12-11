// SwiftBar — 100% CSP-Safe Recursive-Descent Math Evaluator (Zero eval/Function)
window.safeEvalMath = function safeEvalMath(expr) {
  const clean = expr.replace(/^\s*=\s*/, "").trim();
  if (!/^[\d\s+\-*/().%]+$/.test(clean) || !/\d/.test(clean)) return null;
  let pos = 0;

  function skip() {
    while (pos < clean.length && clean[pos] === " ") pos++;
  }

  function peekNextNonSpace(offset = 0) {
    let i = pos + offset;
    while (i < clean.length && clean[i] === " ") i++;
    return clean[i] || "";
  }

  function isModuloHere() {
    if (clean[pos] !== "%") return false;
    const after = peekNextNonSpace(1);
    return /[\d.(+\-]/.test(after);
  }

  function parseExpr() {
    let val = parseTerm();
    while (true) {
      skip();
      if (clean[pos] === "+") {
        pos++;
        val += parseTerm();
      } else if (clean[pos] === "-") {
        pos++;
        val -= parseTerm();
      } else {
        break;
      }
    }
    return val;
  }

  function parseTerm() {
    let val = parseFactor();
    while (true) {
      skip();
      if (clean[pos] === "*") {
        pos++;
        val *= parseFactor();
      } else if (clean[pos] === "/") {
        pos++;
        const d = parseFactor();
        if (d === 0) throw new Error("div0");
        val /= d;
      } else if (isModuloHere()) {
        pos++;
        const d = parseFactor();
        if (d === 0) throw new Error("div0");
        val %= d;
      } else {
        break;
      }
    }
    return val;
  }

  function parseFactor() {
    skip();
    if (clean[pos] === "-") {
      pos++;
      return -parseFactor();
    }
    if (clean[pos] === "+") {
      pos++;
      return parseFactor();
    }

    let num;
    if (clean[pos] === "(") {
      pos++;
      num = parseExpr();
      skip();
      if (clean[pos] !== ")") throw new Error("paren");
      pos++;
    } else {
      const start = pos;
      while (pos < clean.length && /[\d.]/.test(clean[pos])) pos++;
      if (start === pos) throw new Error("num");
      num = parseFloat(clean.slice(start, pos));
      if (Number.isNaN(num)) throw new Error("nan");
    }

    skip();
    while (clean[pos] === "%" && !isModuloHere()) {
      pos++;
      num = num / 100;
      skip();
    }
    return num;
  }

  try {
    const out = parseExpr();
    skip();
    if (pos !== clean.length || !Number.isFinite(out)) return null;
    return Number(out.toFixed(6));
  } catch {
    return null;
  }
};
