"""Tests for the OpenFOAM dictionary parser."""

import pytest
from aggelos.parser import SimpleParser, DictValue, ValueType


@pytest.fixture
def parser():
    """Create a parser instance."""
    return SimpleParser()


class TestSimpleParser:
    """Tests for SimpleParser."""

    def test_parse_simple_dict(self, parser):
        """Test parsing a simple dictionary."""
        content = """
FoamFile
{
    version     2.0;
    format      ascii;
    class       dictionary;
    object      testDict;
}

key1    value1;
key2    42;
key3    3.14;
"""
        doc = parser.parse_string(content)

        assert doc.header is not None
        assert doc.header.version == "2.0"
        assert doc.header.object_ == "testDict"

        assert doc.get_value("key1") is not None
        assert doc.get_value("key1").raw == "value1"
        assert doc.get_value("key2").parsed == 42
        assert doc.get_value("key3").parsed == 3.14

    def test_parse_nested_block(self, parser):
        """Test parsing nested blocks."""
        content = """
FoamFile
{
    version     2.0;
    format      ascii;
    class       dictionary;
    object      testDict;
}

outer
{
    inner
    {
        value   123;
    }
    level1  hello;
}
"""
        doc = parser.parse_string(content)

        assert doc.get_value("outer.level1") is not None
        assert doc.get_value("outer.level1").raw == "hello"
        assert doc.get_value("outer.inner.value") is not None
        assert doc.get_value("outer.inner.value").parsed == 123

    def test_parse_list(self, parser):
        """Test parsing list values."""
        content = """
FoamFile
{
    version     2.0;
    format      ascii;
    class       dictionary;
    object      testDict;
}

phases (water air);
values (1 2 3 4 5);
"""
        doc = parser.parse_string(content)

        phases = doc.get_value("phases")
        assert phases is not None
        assert phases.value_type == ValueType.LIST
        assert "water" in phases.parsed
        assert "air" in phases.parsed

    def test_parse_dimension(self, parser):
        """Test parsing dimension values."""
        content = """
FoamFile
{
    version     2.0;
    format      ascii;
    class       dictionary;
    object      testDict;
}

nu    [0 2 -1 0 0 0 0] 1e-06;
"""
        doc = parser.parse_string(content)

        # nu should be parsed (dimension + value combined)
        nu = doc.get_value("nu")
        assert nu is not None

    def test_set_value(self, parser):
        """Test setting a value."""
        content = """
FoamFile
{
    version     2.0;
    format      ascii;
    class       dictionary;
    object      testDict;
}

outer
{
    value   100;
}
"""
        doc = parser.parse_string(content)

        # Modify value
        new_value = DictValue(raw="200", parsed=200, value_type=ValueType.INTEGER)
        result = doc.set_value("outer.value", new_value)
        assert result is True

        # Verify modification
        assert doc.get_value("outer.value").raw == "200"

    def test_roundtrip(self, parser):
        """Test parse -> modify -> write -> parse roundtrip."""
        content = """FoamFile
{
    version     2.0;
    format      ascii;
    class       dictionary;
    object      testDict;
}

key1    value1;
"""
        doc = parser.parse_string(content)

        # Modify
        new_value = DictValue(raw="newValue")
        doc.set_value("key1", new_value)

        # Write back to string
        output = parser.to_string(doc)

        # Parse again
        doc2 = parser.parse_string(output)
        assert doc2.get_value("key1").raw == "newValue"


class TestTransportProperties:
    """Tests with realistic transportProperties content."""

    def test_parse_transport_properties(self, parser):
        """Test parsing a realistic transportProperties file."""
        content = """
FoamFile
{
    version     2.0;
    format      ascii;
    class       dictionary;
    object      transportProperties;
}

phases (water air);

water
{
    transportModel  Newtonian;
    nu              1e-06;
    rho             1000;
}

air
{
    transportModel  Newtonian;
    nu              1.48e-05;
    rho             1;
}

sigma   0.07;
"""
        doc = parser.parse_string(content)

        assert doc.header.object_ == "transportProperties"

        # Check phases
        phases = doc.get_value("phases")
        assert phases is not None

        # Check water properties
        assert doc.get_value("water.transportModel").raw == "Newtonian"
        assert doc.get_value("water.nu").parsed == 1e-06
        assert doc.get_value("water.rho").parsed == 1000

        # Check air properties
        assert doc.get_value("air.nu").parsed == 1.48e-05

        # Check surface tension
        assert doc.get_value("sigma").parsed == 0.07
