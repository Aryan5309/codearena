import { StreamLanguage, HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';

/**
 * Lightweight, genuine CodeMirror 6 StreamLanguage tokenizers for HTML and CSS.
 * Built strictly with already-installed @codemirror/language and @lezer/highlight
 * (zero extra dependencies; never misuses Java/JS highlighting for HTML or CSS).
 */

const htmlParser = {
  name: 'html',
  startState() {
    return { inComment: false, inTag: false, inString: null, expectAttrName: false };
  },
  token(stream, state) {
    if (state.inComment) {
      if (stream.match(/.*?-->/)) {
        state.inComment = false;
      } else {
        stream.skipToEnd();
      }
      return 'comment';
    }

    if (state.inString) {
      const quote = state.inString;
      while (!stream.eol()) {
        const ch = stream.next();
        if (ch === quote) {
          state.inString = null;
          break;
        }
      }
      return 'string';
    }

    if (stream.match('<!--')) {
      state.inComment = true;
      return 'comment';
    }

    if (!state.inTag) {
      if (stream.match(/<!DOCTYPE[^>]*>/i)) {
        return 'meta';
      }
      if (stream.match(/<\/?\s*[a-zA-Z][\w:-]*/)) {
        state.inTag = true;
        state.expectAttrName = true;
        return 'tagName';
      }
      if (stream.match(/&[a-zA-Z0-9#]+;/)) {
        return 'atom';
      }
      stream.next();
      return null;
    }

    if (stream.eatSpace()) {
      return null;
    }
    if (stream.match('/>') || stream.match('>')) {
      state.inTag = false;
      state.expectAttrName = false;
      return 'bracket';
    }
    const peek = stream.peek();
    if (peek === '"' || peek === "'") {
      state.inString = stream.next();
      return 'string';
    }
    if (stream.match('=')) {
      state.expectAttrName = false;
      return 'operator';
    }
    if (stream.match(/[a-zA-Z_:][\w:.-]*/)) {
      return 'attributeName';
    }
    stream.next();
    return null;
  },
  languageData: {
    commentTokens: { block: { open: '<!--', close: '-->' } },
  },
};

const cssParser = {
  name: 'css',
  startState() {
    return { inComment: false, inBlock: 0, inValue: false, inString: null };
  },
  token(stream, state) {
    if (state.inComment) {
      if (stream.match(/.*?\*\//)) {
        state.inComment = false;
      } else {
        stream.skipToEnd();
      }
      return 'comment';
    }

    if (state.inString) {
      const quote = state.inString;
      while (!stream.eol()) {
        const ch = stream.next();
        if (ch === '\\' && !stream.eol()) {
          stream.next();
          continue;
        }
        if (ch === quote) {
          state.inString = null;
          break;
        }
      }
      return 'string';
    }

    if (stream.match('/*')) {
      state.inComment = true;
      return 'comment';
    }

    if (stream.eatSpace()) {
      return null;
    }

    const peek = stream.peek();
    if (peek === '"' || peek === "'") {
      state.inString = stream.next();
      return 'string';
    }

    if (stream.match('{')) {
      state.inBlock += 1;
      state.inValue = false;
      return 'bracket';
    }
    if (stream.match('}')) {
      state.inBlock = Math.max(0, state.inBlock - 1);
      state.inValue = false;
      return 'bracket';
    }
    if (stream.match(';')) {
      state.inValue = false;
      return 'punctuation';
    }
    if (stream.match(/^@[a-zA-Z-]+/)) {
      return 'keyword';
    }
    if (stream.match(/^--[a-zA-Z0-9_-]+/)) {
      return state.inValue ? 'variableName' : 'propertyName';
    }

    if (state.inBlock > 0 && !state.inValue) {
      if (stream.match(':')) {
        state.inValue = true;
        return 'punctuation';
      }
      if (stream.match(/^[a-zA-Z-]+(?=\s*:)/)) {
        return 'propertyName';
      }
      if (stream.match(/^[.#]?[a-zA-Z_][\w-]*/)) {
        return 'className';
      }
    }

    if (state.inValue) {
      if (stream.match(/^#[0-9a-fA-F]{3,8}\b/)) {
        return 'color';
      }
      if (stream.match(/^-?\d+(\.\d+)?(px|rem|em|%|vw|vh|vmin|vmax|ch|fr|s|ms|deg)?\b/)) {
        return 'number';
      }
      if (stream.match(/^[a-zA-Z-]+(?=\()/)) {
        return 'function';
      }
      if (stream.match(/^!important\b/)) {
        return 'keyword';
      }
      if (stream.match(/^[a-zA-Z-]+/)) {
        return 'atom';
      }
      stream.next();
      return null;
    }

    // Outside declaration block (selectors)
    if (stream.match(/^#[a-zA-Z_][\w-]*/)) {
      return 'labelName';
    }
    if (stream.match(/^\.[a-zA-Z_][\w-]*/)) {
      return 'className';
    }
    if (stream.match(/^::?[a-zA-Z-]+/)) {
      return 'keyword';
    }
    if (stream.match(/^[a-zA-Z*][\w-]*/)) {
      return 'tagName';
    }
    if (stream.match(/[,>+~]/)) {
      return 'operator';
    }
    stream.next();
    return null;
  },
  languageData: {
    commentTokens: { block: { open: '/*', close: '*/' } },
  },
};

export const htmlLanguage = StreamLanguage.define(htmlParser);
export const cssLanguage = StreamLanguage.define(cssParser);

export const warmLightHighlightStyle = syntaxHighlighting(
  HighlightStyle.define([
    { tag: [t.keyword, t.controlKeyword], color: '#B45309', fontWeight: '600' },
    { tag: [t.tagName, t.typeName], color: '#C2410C', fontWeight: '600' },
    { tag: [t.attributeName, t.propertyName], color: '#0369A1' },
    { tag: [t.className, t.labelName], color: '#7C2D12', fontWeight: '600' },
    { tag: [t.string, t.special(t.string)], color: '#047857' },
    { tag: [t.number, t.color, t.atom], color: '#6D28D9' },
    { tag: [t.comment, t.meta], color: '#78716C', fontStyle: 'italic' },
    { tag: [t.variableName], color: '#0F766E' },
    { tag: [t.operator, t.bracket, t.punctuation], color: '#57534E' },
    { tag: [t.function(t.variableName)], color: '#1D4ED8' },
  ]),
);
