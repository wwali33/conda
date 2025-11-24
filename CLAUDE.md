# CLAUDE.md - AI Assistant Guide for conda

This document provides guidance for AI assistants working with the conda codebase.

## Project Overview

**Conda** is a cross-platform, language-agnostic binary package manager written in Python. It manages environments and packages for various systems including Miniforge and Anaconda Distribution.

- **Language**: Python 3.9+
- **License**: BSD-3-Clause
- **Versioning**: CalVer (YY.MM.MICRO)
- **Entry Point**: `conda.cli.main_pip:main`

## Repository Structure

```
conda/
├── conda/              # Main source code
│   ├── __init__.py     # Package init, version, exceptions
│   ├── api.py          # High-level public API
│   ├── activate.py     # Shell activation logic
│   ├── resolve.py      # SAT solver wrapper
│   ├── exceptions.py   # All exception types
│   ├── base/           # Configuration & context
│   ├── cli/            # Command line interface
│   ├── core/           # Core solving & package management
│   ├── gateways/       # I/O & network abstraction layer
│   ├── models/         # Data transfer objects
│   ├── plugins/        # Plugin system
│   ├── env/            # Environment file handling
│   ├── common/         # Utility library
│   ├── auxlib/         # Auxiliary library (vendored)
│   ├── trust/          # Signature verification
│   ├── notices/        # User notices system
│   ├── testing/        # Test utilities & fixtures
│   └── shell/          # Shell integration files
├── conda_env/          # Environment management package
├── tests/              # Test suite (mirrors source structure)
├── docs/               # Documentation
├── news/               # Release news fragments
├── recipe/             # conda-build recipe
└── dev/                # Development scripts
```

## Architecture Layers

The codebase follows a layered architecture with clear separation:

```
gateways (I/O)          ← External resource access
    ↑
models (DTOs)           ← Data transfer objects only
    ↑
common (utilities)      ← Shared utilities
    ↑
base (context)          ← Configuration management
    ↑
cli/core/... (business) ← Business logic
```

**Key Rule**: Lower layers cannot import from higher layers. Models cannot import from gateways.

## Key Subsystems

### CLI (`conda/cli/`)
- One file per command pattern: `main_*.py`
- Each command implements `configure_parser()` and `execute()`
- Commands: install, create, update, remove, activate, config, etc.

### Solver (`conda/core/solve.py`, `conda/resolve.py`)
- SAT-based dependency resolution
- Default solver: pycosat
- Pluggable via `conda_solvers()` hook

### Plugin System (`conda/plugins/`)
- Uses pluggy for extensibility
- Hook specifications in `hookspec.py`
- Types: solvers, subcommands, virtual packages, auth handlers, etc.

### Context (`conda/base/context.py`)
- Global configuration singleton
- Aggregates .condarc, environment variables, CLI arguments

### Gateways (`conda/gateways/`)
- Abstraction for external resources
- Network: `connection/` (HTTP sessions, downloads)
- Disk: `disk/` (file operations, linking)

## Development Commands

### Testing
```bash
# Run unit tests
make unit
# or
pytest -m "not integration and not installed"

# Run integration tests
make integration
# or
pytest -m "integration and not installed"

# Run specific test
pytest tests/test_create.py -k test_name

# Run with coverage
pytest --cov=conda tests/
```

### Test Markers
- `@pytest.mark.integration` - Integration tests (require network)
- `@pytest.mark.slow` - Slow running tests
- `@pytest.mark.benchmark` - Benchmark tests
- `@pytest.mark.memray` - Memory usage tests

### Code Quality
```bash
# Run pre-commit hooks
pre-commit run --all-files

# Type checking
mypy conda/

# Linting (ruff)
ruff check conda/
ruff format conda/
```

### Build
```bash
# Clean build artifacts
make clean

# Build documentation
make html
```

## Code Conventions

### Import Patterns
- Use relative imports within packages
- Guard type-only imports with `if TYPE_CHECKING:`
- Use `conda.common.serialize.json` instead of stdlib `json`

### Naming Conventions
- `*Record` - Data model for package metadata
- `*Data` - Data access object (e.g., `PrefixData`, `SubdirData`)
- `*Transaction` - Atomic operation group
- `*Action` - Individual file operation
- `*Spec` - Specification/search query
- `*Field` - Data model field types

### Error Handling
- Inherit from `CondaError` for reportable errors
- Use structured error info via `error.dump_map()`
- 40+ exception types in `conda/exceptions.py`

### Decorator Patterns
- `@hookimpl` - Plugin hook implementation
- `@memoizedproperty` - Cached property computation

## Testing Patterns

### Test Organization
Tests mirror the source structure:
```
tests/
├── conftest.py         # Shared fixtures
├── test_*.py           # Unit tests
├── base/               # Base/context tests
├── cli/                # CLI tests
├── core/               # Core solver tests
├── gateways/           # I/O layer tests
├── models/             # Data model tests
├── plugins/            # Plugin tests
└── data/               # Test data (not executed)
```

### Common Fixtures
```python
# From conftest.py
@pytest.fixture
def clear_cache():           # Clear SubdirData cache
@pytest.fixture
def plugin_manager():        # Mock plugin manager
@pytest.fixture
def minimal_env(tmp_path):   # Minimal conda environment
```

### Fixture Plugins
```python
pytest_plugins = (
    "conda.testing.gateways.fixtures",
    "conda.testing.notices.fixtures",
    "conda.testing.fixtures",
    "tests.fixtures_jlap",
)
```

## Configuration

### Configuration Sources (priority order)
1. Command-line arguments
2. Environment variables (`CONDA_*`)
3. User condarc (`~/.condarc`)
4. System condarc

### Key Environment Variables
- `CONDA_ROOT` - Installation root
- `CONDA_PREFIX` - Active environment
- `CONDA_DEFAULT_ENV` - Default environment name
- `CONDA_JSON` - Force JSON output
- `CONDA_NO_PLUGINS` - Disable external plugins

## Adding New Features

### Adding a CLI Command
1. Create `conda/cli/main_<command>.py`
2. Implement `configure_parser(sub_parsers, **kwargs)` returning ArgumentParser
3. Implement `execute(args, **kwargs)` returning exit code

### Adding a Plugin Hook
1. Define hook specification in `conda/plugins/hookspec.py`
2. Add type hints in `conda/plugins/types.py`
3. Update plugin manager in `conda/plugins/manager.py`

### Adding Tests
1. Create test file in appropriate `tests/` subdirectory
2. Use fixtures from `conda.testing` module
3. Mark with appropriate markers (`integration`, `slow`, etc.)

## Pre-commit Hooks

The project uses pre-commit with:
- `pre-commit-hooks` - Standard cleanup (trailing whitespace, YAML validation)
- `insert-license` - Auto-inject license headers
- `blacken-docs` - Format Python in docstrings
- `ruff` - Linting and formatting
- `yamlfmt` - YAML formatting
- `check-jsonschema` - GitHub workflow validation

## CI/CD

GitHub Actions workflows run:
- **Tests**: Windows, Linux (x64/ARM), macOS (x64/ARM)
- **Python versions**: 3.9, 3.10, 3.11, 3.12, 3.13
- **Channels**: defaults, conda-forge
- **Type checking**: mypy
- **Benchmarks**: CodSpeed
- **Memory profiling**: memray

Test splitting is used for parallel execution (`pytest-split`).

## Key Dependencies

- `pluggy` (>=1.0.0) - Plugin system
- `pycosat` (>=0.6.3) - SAT solver
- `requests` (>=2.28.0) - HTTP client
- `ruamel.yaml` (>=0.11.14) - YAML parsing
- `boltons` (>=23.0.0) - Utility functions
- `conda-package-handling` (>=2.2.0) - Package formats
- `archspec` (>=0.2.3) - CPU architecture specs

## Common Tasks for AI Assistants

### When Modifying Code
1. Read existing code before making changes
2. Follow the layered architecture (don't violate import rules)
3. Add type hints (enforced by mypy in strict mode)
4. Match existing naming conventions
5. Don't add unnecessary abstractions

### When Adding Tests
1. Place tests in the corresponding `tests/` subdirectory
2. Use existing fixtures from `conda.testing`
3. Mark integration tests appropriately
4. Keep test data in `tests/data/`

### When Debugging
- Check `conda/base/context.py` for configuration issues
- Exceptions are in `conda/exceptions.py`
- Use `python -m conda info --verbose` for environment info
- Check `conda config --show-sources` for configuration sources

## Capitalization Standards

1. Use lowercase "conda" in general text
2. Use code formatting for the command: `conda`
3. Capitalize "Conda" only at the start of sentences (non-command context)

## Links

- **Documentation**: https://docs.conda.io/projects/conda/en/stable/
- **Repository**: https://github.com/conda/conda
- **Issues**: https://github.com/conda/conda/issues
- **Changelog**: https://github.com/conda/conda/blob/main/CHANGELOG.md
