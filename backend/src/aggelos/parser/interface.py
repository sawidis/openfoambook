"""Abstract interface for OpenFOAM dictionary parsers."""

from abc import ABC, abstractmethod
from pathlib import Path
from typing import Optional

from .models import DictDocument, ParseError


class ParserInterface(ABC):
    """Abstract interface for OpenFOAM dictionary parsers.

    This interface allows swapping parser implementations without
    affecting the rest of the application.
    """

    @abstractmethod
    def parse(self, path: Path) -> DictDocument:
        """Parse an OpenFOAM dictionary file.

        Args:
            path: Path to the dictionary file.

        Returns:
            Parsed document structure.

        Raises:
            ParserError: If parsing fails.
        """
        ...

    @abstractmethod
    def parse_string(self, content: str, filename: Optional[str] = None) -> DictDocument:
        """Parse an OpenFOAM dictionary from a string.

        Args:
            content: The dictionary content as a string.
            filename: Optional filename for error messages.

        Returns:
            Parsed document structure.

        Raises:
            ParserError: If parsing fails.
        """
        ...

    @abstractmethod
    def write(self, doc: DictDocument, path: Path) -> None:
        """Write a document back to a file.

        Args:
            doc: The document to write.
            path: Path to write to.
        """
        ...

    @abstractmethod
    def to_string(self, doc: DictDocument) -> str:
        """Convert a document to its string representation.

        Args:
            doc: The document to convert.

        Returns:
            The dictionary as a string.
        """
        ...

    @abstractmethod
    def validate(self, doc: DictDocument) -> list[ParseError]:
        """Validate a parsed document.

        Args:
            doc: The document to validate.

        Returns:
            List of validation errors (empty if valid).
        """
        ...


class ParserError(Exception):
    """Exception raised when parsing fails."""

    def __init__(self, message: str, errors: Optional[list[ParseError]] = None):
        super().__init__(message)
        self.errors = errors or []
