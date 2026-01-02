"""OpenFOAM dictionary parser package."""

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
from .simple import SimpleParser

__all__ = [
    "ParserInterface",
    "ParserError",
    "DictDocument",
    "DictBlock",
    "DictEntry",
    "DictValue",
    "FoamHeader",
    "ParseError",
    "ValueType",
    "SimpleParser",
]
