// ─────────────────────────────────────────────────────────────────────────────
// Parser: DSL text → LayoutNode tree
//
// Grammar (whitespace-insensitive):
//   file        := node*
//   node        := IDENT '(' param_list? ')' ('{' node* '}')?
//   param_list  := param (',' param)*
//   param       := IDENT ':' value
//   value       := STRING | NUMBER | IDENT
// ─────────────────────────────────────────────────────────────────────────────

import type { LayoutNode, NodeKind } from "./types.ts";

// ── Tokenizer ───────────────────────────────────────────────────────────────

type TokenType = "ident" | "string" | "number" | "punct";

interface Token {
  type: TokenType;
  value: string;
}

const PUNCT = new Set(["(", ")", "{", "}", ",", ":"]);

export class ParseError extends Error {
  constructor(
    message: string,
    public pos: number,
  ) {
    super(message);
    this.name = "ParseError";
  }
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    // Whitespace
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Punctuation
    if (PUNCT.has(ch)) {
      tokens.push({ type: "punct", value: ch });
      i++;
      continue;
    }

    // String literal
    if (ch === '"') {
      let j = i + 1;
      let str = "";
      while (j < input.length && input[j] !== '"') {
        if (input[j] === "\\") {
          str += input[j + 1] ?? "";
          j += 2;
        } else {
          str += input[j];
          j++;
        }
      }
      if (j >= input.length) throw new ParseError("Unterminated string", i);
      tokens.push({ type: "string", value: str });
      i = j + 1;
      continue;
    }

    // Number
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < input.length && /[0-9.]/.test(input[j])) j++;
      tokens.push({ type: "number", value: input.slice(i, j) });
      i = j;
      continue;
    }

    // Identifier or keyword
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < input.length && /[A-Za-z0-9_-]/.test(input[j])) j++;
      tokens.push({ type: "ident", value: input.slice(i, j) });
      i = j;
      continue;
    }

    throw new ParseError(`Unexpected character '${ch}'`, i);
  }

  return tokens;
}

// ── Parser ──────────────────────────────────────────────────────────────────

const VALID_KINDS: ReadonlySet<string> = new Set(["Container", "Element", "Group"]);

class Parser {
  private pos = 0;
  constructor(private tokens: Token[]) {}

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private next(): Token {
    const t = this.tokens[this.pos];
    if (!t) throw new ParseError("Unexpected end of input", -1);
    this.pos++;
    return t;
  }

  private expectPunct(value: string): void {
    const t = this.next();
    if (t.type !== "punct" || t.value !== value) {
      throw new ParseError(`Expected '${value}' but got '${t.value}'`, -1);
    }
  }

  parse(): LayoutNode[] {
    const nodes: LayoutNode[] = [];
    while (this.peek()) {
      nodes.push(this.parseNode());
    }
    return nodes;
  }

  private parseNode(): LayoutNode {
    const kindTok = this.next();
    if (kindTok.type !== "ident" || !VALID_KINDS.has(kindTok.value)) {
      throw new ParseError(
        `Expected node kind (Container | Element | Group) but got '${kindTok.value}'`,
        -1,
      );
    }

    this.expectPunct("(");
    const params = this.peek()?.value === ")" ? {} : this.parseParams();
    this.expectPunct(")");

    const id = params.id;
    if (typeof id !== "string") {
      throw new ParseError(`Node '${kindTok.value}' requires an id: "..." parameter`, -1);
    }

    const node: LayoutNode = { kind: kindTok.value as NodeKind, id };

    // Only assign present fields — keeps the AST honest, no undefined noise.
    if (typeof params.flow === "string") node.flow = params.flow as LayoutNode["flow"];
    if (typeof params.distribute === "string")
      node.distribute = params.distribute as LayoutNode["distribute"];
    if (typeof params.align === "string") node.align = params.align as LayoutNode["align"];
    if (typeof params.basis === "string") node.basis = params.basis as LayoutNode["basis"];
    if (typeof params.gap === "number") node.gap = params.gap;
    if (typeof params.visibility === "string")
      node.visibility = params.visibility as LayoutNode["visibility"];
    if (typeof params.grow === "boolean") node.grow = params.grow;
    if (typeof params.shrink === "boolean") node.shrink = params.shrink;
    if (typeof params.wrap === "boolean") node.wrap = params.wrap;

    // Optional children block
    if (this.peek()?.value === "{") {
      this.next(); // consume '{'
      node.children = [];
      while (this.peek()?.value !== "}") {
        node.children.push(this.parseNode());
      }
      this.next(); // consume '}'
    }

    return node;
  }

  private parseParams(): Record<string, unknown> {
    const params: Record<string, unknown> = {};
    for (;;) {
      const keyTok = this.next();
      if (keyTok.type !== "ident") {
        throw new ParseError(`Expected parameter name but got '${keyTok.value}'`, -1);
      }
      this.expectPunct(":");
      const value = this.parseValue();
      params[keyTok.value] = value;
      if (this.peek()?.value === ",") {
        this.next();
        continue;
      }
      break;
    }
    return params;
  }

  private parseValue(): unknown {
    const t = this.next();
    if (t.type === "string") return t.value;
    if (t.type === "number") return Number(t.value);
    if (t.type === "ident") {
      if (t.value === "true") return true;
      if (t.value === "false") return false;
      return t.value;
    }
    throw new ParseError(`Expected value but got '${t.value}'`, -1);
  }
}

/** Parse DSL text into a forest of layout nodes. */
export function parse(input: string): LayoutNode[] {
  return new Parser(tokenize(input)).parse();
}
