// Tiny safe expression language for track "expr" and scene "visibleWhen" fields. No eval.
// Grammar: numbers, @BEAT refs, variables, pi/f, comparisons (== != < > <= >=), logic (&& ||), + - * /,
// parentheses, min/max/clamp/sin/cos/abs/floor/ceil/round/sqrt/pow.
import { beatFrame } from "./refs.ts";
import type { Beats } from "./refs.ts";

type Tok = { t: "num"; v: number } | { t: "id"; v: string } | { t: "beat"; v: string } | { t: "op"; v: string };
export type Expr =
  | { n: "num"; v: number }
  | { n: "var"; name: string }
  | { n: "beat"; name: string }
  | { n: "neg"; a: Expr }
  | { n: "not"; a: Expr }
  | { n: "bin"; op: string; a: Expr; b: Expr }
  | { n: "call"; fn: string; args: Expr[] };

export type EvalContext = { vars?: Record<string, number>; beats: Beats; frame?: number };

const isDigit = (c: string) => c >= "0" && c <= "9";
const isIdent = (c: string) => /[A-Za-z_]/.test(c);
const isIdentPart = (c: string) => /[A-Za-z0-9_]/.test(c);
const TWO = ["==", "!=", "<=", ">=", "&&", "||"];

export function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (isDigit(c) || (c === "." && isDigit(src[i + 1]))) {
      let j = i;
      while (j < src.length && (isDigit(src[j]) || src[j] === ".")) j++;
      const v = Number(src.slice(i, j));
      if (!Number.isFinite(v)) throw new Error(`bad number at ${i}`);
      out.push({ t: "num", v }); i = j; continue;
    }
    if (c === "@") {
      let j = i + 1;
      if (!isIdent(src[j] ?? "")) throw new Error(`bad beat ref at ${i}`);
      while (j < src.length && isIdentPart(src[j])) j++;
      out.push({ t: "beat", v: src.slice(i + 1, j) }); i = j; continue;
    }
    if (isIdent(c)) {
      let j = i;
      while (j < src.length && isIdentPart(src[j])) j++;
      out.push({ t: "id", v: src.slice(i, j) }); i = j; continue;
    }
    const two = src.slice(i, i + 2);
    if (TWO.includes(two)) { out.push({ t: "op", v: two }); i += 2; continue; }
    if ("+-*/(),<>!".includes(c)) { out.push({ t: "op", v: c }); i++; continue; }
    throw new Error(`unexpected character "${c}" at ${i}`);
  }
  return out;
}

class Parser {
  private i = 0;
  private toks: Tok[];
  constructor(toks: Tok[]) { this.toks = toks; }
  peek(): Tok | undefined { return this.toks[this.i]; }
  take(): Tok { const t = this.toks[this.i++]; if (!t) throw new Error("unexpected end of expression"); return t; }
  isOp(v: string) { const t = this.peek(); return t?.t === "op" && t.v === v; }
  expectOp(v: string) { if (!this.isOp(v)) throw new Error(`expected "${v}"`); this.i++; }

  parse(): Expr {
    const e = this.or();
    if (this.i !== this.toks.length) throw new Error(`unexpected token at ${this.i}`);
    return e;
  }
  or(): Expr {
    let a = this.and();
    while (this.isOp("||")) { this.i++; a = { n: "bin", op: "||", a, b: this.and() }; }
    return a;
  }
  and(): Expr {
    let a = this.cmp();
    while (this.isOp("&&")) { this.i++; a = { n: "bin", op: "&&", a, b: this.cmp() }; }
    return a;
  }
  cmp(): Expr {
    let a = this.add();
    while (this.isOp("==") || this.isOp("!=") || this.isOp("<") || this.isOp(">") || this.isOp("<=") || this.isOp(">=")) {
      const op = (this.take() as { v: string }).v;
      a = { n: "bin", op, a, b: this.add() };
    }
    return a;
  }
  add(): Expr {
    let a = this.mul();
    while (this.isOp("+") || this.isOp("-")) { const op = (this.take() as { v: string }).v; a = { n: "bin", op, a, b: this.mul() }; }
    return a;
  }
  mul(): Expr {
    let a = this.unary();
    while (this.isOp("*") || this.isOp("/")) { const op = (this.take() as { v: string }).v; a = { n: "bin", op, a, b: this.unary() }; }
    return a;
  }
  unary(): Expr {
    if (this.isOp("-")) { this.i++; return { n: "neg", a: this.unary() }; }
    if (this.isOp("+")) { this.i++; return this.unary(); }
    if (this.isOp("!")) { this.i++; return { n: "not", a: this.unary() }; }
    return this.primary();
  }
  primary(): Expr {
    const t = this.take();
    if (t.t === "num") return { n: "num", v: t.v };
    if (t.t === "beat") return { n: "beat", name: t.v };
    if (t.t === "op" && t.v === "(") {
      const e = this.or();
      this.expectOp(")");
      return e;
    }
    if (t.t === "id") {
      if (this.isOp("(")) {
        this.i++;
        const args: Expr[] = [];
        if (!this.isOp(")")) {
          for (;;) {
            args.push(this.or());
            if (this.isOp(",")) { this.i++; continue; }
            break;
          }
        }
        this.expectOp(")");
        return { n: "call", fn: t.v, args };
      }
      if (t.v === "true") return { n: "num", v: 1 };
      if (t.v === "false") return { n: "num", v: 0 };
      return { n: "var", name: t.v };
    }
    throw new Error(`unexpected "${t.t}"`);
  }
}

export function parseExpr(src: string): Expr {
  return new Parser(tokenize(src)).parse();
}

export const EXPR_FUNCTIONS = ["min","max","clamp","sin","cos","abs","floor","ceil","round","sqrt","pow"];
const FUNCS: Record<string, (args: number[]) => number> = {
  min: (a) => Math.min(...a),
  max: (a) => Math.max(...a),
  clamp: (a) => Math.max(a[1], Math.min(a[2], a[0])),
  sin: (a) => Math.sin(a[0]),
  cos: (a) => Math.cos(a[0]),
  abs: (a) => Math.abs(a[0]),
  floor: (a) => Math.floor(a[0]),
  ceil: (a) => Math.ceil(a[0]),
  round: (a) => Math.round(a[0]),
  sqrt: (a) => Math.sqrt(a[0]),
  pow: (a) => Math.pow(a[0], a[1]),
};

export function evalExpr(e: Expr, ctx: EvalContext): number {
  switch (e.n) {
    case "num": return e.v;
    case "beat": return beatFrame(e.name, ctx.beats);
    case "var":
      if (e.name === "pi") return Math.PI;
      if (e.name === "f") return ctx.frame ?? 0;
      if (ctx.vars && e.name in ctx.vars) return ctx.vars[e.name];
      throw new Error(`unknown variable "${e.name}"`);
    case "neg": return -evalExpr(e.a, ctx);
    case "not": return evalExpr(e.a, ctx) ? 0 : 1;
    case "bin": {
      if (e.op === "&&") return evalExpr(e.a, ctx) ? (evalExpr(e.b, ctx) ? 1 : 0) : 0;
      if (e.op === "||") return evalExpr(e.a, ctx) ? 1 : (evalExpr(e.b, ctx) ? 1 : 0);
      const a = evalExpr(e.a, ctx), b = evalExpr(e.b, ctx);
      if (e.op === "+") return a + b;
      if (e.op === "-") return a - b;
      if (e.op === "*") return a * b;
      if (e.op === "/") return a / b;
      if (e.op === "==") return a === b ? 1 : 0;
      if (e.op === "!=") return a !== b ? 1 : 0;
      if (e.op === "<") return a < b ? 1 : 0;
      if (e.op === ">") return a > b ? 1 : 0;
      if (e.op === "<=") return a <= b ? 1 : 0;
      if (e.op === ">=") return a >= b ? 1 : 0;
      throw new Error(`unknown operator "${e.op}"`);
    }
    case "call": {
      const fn = FUNCS[e.fn];
      if (!fn) throw new Error(`unknown function "${e.fn}"`);
      return fn(e.args.map((a) => evalExpr(a, ctx)));
    }
  }
}

export function compileExpr(src: string): (ctx: EvalContext) => number {
  const ast = parseExpr(src);
  return (ctx) => evalExpr(ast, ctx);
}
