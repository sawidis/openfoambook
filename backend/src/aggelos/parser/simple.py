"""Simple OpenFOAM dictionary parser implementation."""

import re
from pathlib import Path
from typing import Optional

from .interface import ParserInterface, ParserError
from .models import (
    DictDocument,
    DictBlock,
    DictEntry,
    DictValue,
    FoamHeader,
    ParseError,
    ValueType,
)


class SimpleParser(ParserInterface):
    """A simple parser for OpenFOAM dictionaries.

    Handles most common dictionary syntax. Can be replaced with a more
    robust implementation if needed.
    """

    # Token patterns
    COMMENT_SINGLE = re.compile(r"//.*$", re.MULTILINE)
    COMMENT_MULTI = re.compile(r"/\*.*?\*/", re.DOTALL)
    IDENTIFIER = re.compile(r'[a-zA-Z_][a-zA-Z0-9_.*<>-]*')
    NUMBER = re.compile(r"-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?")
    STRING_QUOTED = re.compile(r'"[^"]*"')
    DIMENSION = re.compile(r"\[\s*(?:-?\d+(?:\s+-?\d+)*)\s*\]")
    LIST_START = re.compile(r"\(")
    LIST_END = re.compile(r"\)")
    BLOCK_START = re.compile(r"\{")
    BLOCK_END = re.compile(r"\}")
    SEMICOLON = re.compile(r";")
    PREPROCESSOR = re.compile(r"#\w+")

    def __init__(self):
        self._content: str = ""
        self._pos: int = 0
        self._line: int = 1
        self._errors: list[ParseError] = []

    def parse(self, path: Path) -> DictDocument:
        """Parse an OpenFOAM dictionary file."""
        content = path.read_text()
        doc = self.parse_string(content, str(path))
        doc.file_path = str(path)
        return doc

    def parse_string(self, content: str, filename: Optional[str] = None) -> DictDocument:
        """Parse an OpenFOAM dictionary from a string."""
        self._content = content
        self._pos = 0
        self._line = 1
        self._errors = []

        doc = DictDocument(raw_content=content, file_path=filename)

        # Strip comments for parsing but preserve original
        stripped = self._strip_comments(content)
        self._content = stripped

        try:
            # Parse FoamFile header if present
            doc.header = self._parse_header()

            # Parse remaining content as root block
            doc.root = self._parse_block_content("root")

        except Exception as e:
            raise ParserError(f"Parse error: {e}", self._errors)

        if self._errors:
            raise ParserError("Parsing completed with errors", self._errors)

        return doc

    def write(self, doc: DictDocument, path: Path) -> None:
        """Write a document back to a file."""
        content = self.to_string(doc)
        path.write_text(content)

    def to_string(self, doc: DictDocument) -> str:
        """Convert a document to its string representation."""
        lines = []

        # Write header
        if doc.header:
            lines.append("FoamFile")
            lines.append("{")
            lines.append(f'    version     {doc.header.version};')
            lines.append(f'    format      {doc.header.format};')
            lines.append(f'    class       {doc.header.class_};')
            if doc.header.location:
                lines.append(f'    location    "{doc.header.location}";')
            lines.append(f'    object      {doc.header.object_};')
            lines.append("}")
            lines.append("")

        # Write root block content
        lines.extend(self._block_to_lines(doc.root, indent=0))

        return "\n".join(lines) + "\n"

    def validate(self, doc: DictDocument) -> list[ParseError]:
        """Validate a parsed document."""
        errors = []
        # Basic validation - can be extended
        if doc.header and not doc.header.object_:
            errors.append(ParseError("FoamFile header missing 'object' field"))
        return errors

    def _strip_comments(self, content: str) -> str:
        """Remove comments from content."""
        # Remove multi-line comments first
        content = self.COMMENT_MULTI.sub("", content)
        # Remove single-line comments
        content = self.COMMENT_SINGLE.sub("", content)
        return content

    def _skip_whitespace(self) -> None:
        """Skip whitespace and track line numbers."""
        while self._pos < len(self._content):
            ch = self._content[self._pos]
            if ch == "\n":
                self._line += 1
                self._pos += 1
            elif ch.isspace():
                self._pos += 1
            else:
                break

    def _peek(self, pattern: re.Pattern) -> Optional[re.Match]:
        """Check if pattern matches at current position."""
        return pattern.match(self._content, self._pos)

    def _consume(self, pattern: re.Pattern) -> Optional[str]:
        """Consume and return matched text, or None."""
        match = pattern.match(self._content, self._pos)
        if match:
            self._pos = match.end()
            return match.group()
        return None

    def _expect(self, pattern: re.Pattern, name: str) -> str:
        """Consume pattern or raise error."""
        result = self._consume(pattern)
        if result is None:
            self._errors.append(ParseError(f"Expected {name}", self._line))
            raise ParserError(f"Expected {name} at line {self._line}")
        return result

    def _parse_header(self) -> Optional[FoamHeader]:
        """Parse FoamFile header if present."""
        self._skip_whitespace()

        # Check for FoamFile keyword
        if not self._content[self._pos:].startswith("FoamFile"):
            return None

        self._pos += len("FoamFile")
        self._skip_whitespace()
        self._expect(self.BLOCK_START, "{")

        header = FoamHeader()

        # Parse header entries
        while True:
            self._skip_whitespace()
            if self._peek(self.BLOCK_END):
                self._consume(self.BLOCK_END)
                break

            key = self._consume(self.IDENTIFIER)
            if not key:
                break

            self._skip_whitespace()
            value = self._parse_value()
            self._skip_whitespace()
            self._consume(self.SEMICOLON)

            if key == "version":
                header.version = value.raw
            elif key == "format":
                header.format = value.raw
            elif key == "class":
                header.class_ = value.raw
            elif key == "location":
                header.location = value.raw.strip('"')
            elif key == "object":
                header.object_ = value.raw

        return header

    def _parse_block_content(self, name: str) -> DictBlock:
        """Parse the content of a block (entries and sub-blocks)."""
        block = DictBlock(name=name, line_number=self._line)

        while True:
            self._skip_whitespace()

            if self._pos >= len(self._content):
                break

            if self._peek(self.BLOCK_END):
                break

            # Skip preprocessor directives
            if self._peek(self.PREPROCESSOR):
                self._consume(self.PREPROCESSOR)
                # Skip to end of line
                while self._pos < len(self._content) and self._content[self._pos] != "\n":
                    self._pos += 1
                continue

            # Try to parse an entry or sub-block
            start_line = self._line
            key = self._consume(self.IDENTIFIER)
            if not key:
                # Could be a bare value or something unexpected
                break

            self._skip_whitespace()

            # Check if this is a sub-block
            if self._peek(self.BLOCK_START):
                self._consume(self.BLOCK_START)
                sub_block = self._parse_block_content(key)
                sub_block.line_number = start_line
                self._skip_whitespace()
                self._consume(self.BLOCK_END)
                self._skip_whitespace()
                self._consume(self.SEMICOLON)  # Optional semicolon after block
                block.blocks.append(sub_block)
            else:
                # This is a key-value entry
                value = self._parse_value()
                self._skip_whitespace()
                self._consume(self.SEMICOLON)
                entry = DictEntry(key=key, value=value, line_number=start_line)
                block.entries.append(entry)

        return block

    def _parse_value(self) -> DictValue:
        """Parse a value (scalar, list, dimension, etc.)."""
        self._skip_whitespace()
        start_pos = self._pos

        # Try dimension first: [0 2 -1 0 0 0 0]
        if dim := self._consume(self.DIMENSION):
            return DictValue(raw=dim, value_type=ValueType.DIMENSION)

        # Try list: (...)
        if self._peek(self.LIST_START):
            return self._parse_list()

        # Try quoted string
        if quoted := self._consume(self.STRING_QUOTED):
            return DictValue(raw=quoted, parsed=quoted[1:-1], value_type=ValueType.STRING)

        # Collect tokens until semicolon or block
        tokens = []
        while self._pos < len(self._content):
            self._skip_whitespace()
            if self._peek(self.SEMICOLON) or self._peek(self.BLOCK_START) or self._peek(self.BLOCK_END):
                break

            # Try number
            if num := self._consume(self.NUMBER):
                tokens.append(num)
                continue

            # Try identifier
            if ident := self._consume(self.IDENTIFIER):
                tokens.append(ident)
                continue

            # Try list
            if self._peek(self.LIST_START):
                list_val = self._parse_list()
                tokens.append(list_val.raw)
                continue

            # Try dimension
            if dim := self._consume(self.DIMENSION):
                tokens.append(dim)
                continue

            # Unknown character - skip it
            self._pos += 1

        raw = " ".join(tokens)
        return self._classify_value(raw)

    def _parse_list(self) -> DictValue:
        """Parse a list value (...)."""
        self._expect(self.LIST_START, "(")
        items = []
        depth = 1

        start = self._pos
        while self._pos < len(self._content) and depth > 0:
            ch = self._content[self._pos]
            if ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
            self._pos += 1

        content = self._content[start : self._pos - 1]
        raw = f"({content})"

        # Try to parse items
        item_tokens = content.split()
        parsed = []
        for token in item_tokens:
            try:
                if "." in token or "e" in token.lower():
                    parsed.append(float(token))
                else:
                    parsed.append(int(token))
            except ValueError:
                parsed.append(token)

        return DictValue(raw=raw, parsed=parsed, value_type=ValueType.LIST)

    def _classify_value(self, raw: str) -> DictValue:
        """Classify and parse a raw value string."""
        raw = raw.strip()

        if not raw:
            return DictValue(raw="", value_type=ValueType.STRING)

        # Boolean
        if raw.lower() in ("true", "yes", "on"):
            return DictValue(raw=raw, parsed=True, value_type=ValueType.BOOLEAN)
        if raw.lower() in ("false", "no", "off"):
            return DictValue(raw=raw, parsed=False, value_type=ValueType.BOOLEAN)

        # Try number
        try:
            if "." in raw or "e" in raw.lower():
                return DictValue(raw=raw, parsed=float(raw), value_type=ValueType.FLOAT)
            return DictValue(raw=raw, parsed=int(raw), value_type=ValueType.INTEGER)
        except ValueError:
            pass

        # Default to string
        return DictValue(raw=raw, value_type=ValueType.STRING)

    def _block_to_lines(self, block: DictBlock, indent: int) -> list[str]:
        """Convert a block to lines of text."""
        lines = []
        prefix = "    " * indent

        # Write entries
        for entry in block.entries:
            value_str = entry.value.raw
            lines.append(f"{prefix}{entry.key}    {value_str};")

        # Write sub-blocks
        for sub in block.blocks:
            lines.append("")
            lines.append(f"{prefix}{sub.name}")
            lines.append(f"{prefix}{{")
            lines.extend(self._block_to_lines(sub, indent + 1))
            lines.append(f"{prefix}}}")

        return lines
