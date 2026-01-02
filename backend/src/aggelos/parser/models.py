"""Data models for OpenFOAM dictionary parsing."""

from dataclasses import dataclass, field
from typing import Union, Optional
from enum import Enum


class ValueType(Enum):
    """Types of values in OpenFOAM dictionaries."""
    STRING = "string"
    INTEGER = "integer"
    FLOAT = "float"
    BOOLEAN = "boolean"
    LIST = "list"
    DICT = "dict"
    DIMENSION = "dimension"
    VECTOR = "vector"


@dataclass
class DictValue:
    """A value in an OpenFOAM dictionary."""
    raw: str  # Original string representation
    parsed: Union[str, int, float, bool, list, "DictBlock", None] = None
    value_type: ValueType = ValueType.STRING

    def __repr__(self) -> str:
        return f"DictValue({self.raw!r})"


@dataclass
class DictEntry:
    """A key-value entry in an OpenFOAM dictionary."""
    key: str
    value: DictValue
    comment: Optional[str] = None
    line_number: Optional[int] = None

    def __repr__(self) -> str:
        return f"DictEntry({self.key!r}: {self.value})"


@dataclass
class DictBlock:
    """A block/subdictionary in an OpenFOAM dictionary."""
    name: str
    entries: list[DictEntry] = field(default_factory=list)
    blocks: list["DictBlock"] = field(default_factory=list)
    comment: Optional[str] = None
    line_number: Optional[int] = None

    def get_entry(self, key: str) -> Optional[DictEntry]:
        """Get an entry by key."""
        for entry in self.entries:
            if entry.key == key:
                return entry
        return None

    def get_block(self, name: str) -> Optional["DictBlock"]:
        """Get a sub-block by name."""
        for block in self.blocks:
            if block.name == name:
                return block
        return None

    def get_value(self, key_path: str) -> Optional[DictValue]:
        """Get a value by dot-notation path (e.g., 'water.nu')."""
        parts = key_path.split(".")
        current: Union[DictBlock, None] = self

        for i, part in enumerate(parts):
            if current is None:
                return None

            if i == len(parts) - 1:
                # Last part - look for entry
                entry = current.get_entry(part)
                return entry.value if entry else None
            else:
                # Not last part - look for sub-block
                current = current.get_block(part)

        return None

    def set_value(self, key_path: str, value: DictValue) -> bool:
        """Set a value by dot-notation path. Returns True if successful."""
        parts = key_path.split(".")
        current: Union[DictBlock, None] = self

        for i, part in enumerate(parts):
            if current is None:
                return False

            if i == len(parts) - 1:
                # Last part - find and update entry
                for entry in current.entries:
                    if entry.key == part:
                        entry.value = value
                        return True
                # Entry not found - create it
                current.entries.append(DictEntry(key=part, value=value))
                return True
            else:
                # Not last part - look for sub-block
                current = current.get_block(part)

        return False


@dataclass
class FoamHeader:
    """The FoamFile header block."""
    version: str = "2.0"
    format: str = "ascii"
    class_: str = "dictionary"
    object_: str = ""
    location: Optional[str] = None


@dataclass
class DictDocument:
    """A complete OpenFOAM dictionary document."""
    header: Optional[FoamHeader] = None
    root: DictBlock = field(default_factory=lambda: DictBlock(name="root"))
    file_path: Optional[str] = None
    raw_content: Optional[str] = None

    def get_value(self, key_path: str) -> Optional[DictValue]:
        """Get a value by dot-notation path."""
        return self.root.get_value(key_path)

    def set_value(self, key_path: str, value: DictValue) -> bool:
        """Set a value by dot-notation path."""
        return self.root.set_value(key_path, value)


@dataclass
class ParseError:
    """An error encountered during parsing."""
    message: str
    line_number: Optional[int] = None
    column: Optional[int] = None

    def __str__(self) -> str:
        loc = ""
        if self.line_number is not None:
            loc = f" at line {self.line_number}"
            if self.column is not None:
                loc += f", column {self.column}"
        return f"{self.message}{loc}"
