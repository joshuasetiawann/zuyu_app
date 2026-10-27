"""Compatibility entry point for the current Siwkolan dictionary audit."""
from pathlib import Path
import runpy

if __name__ == '__main__':
    runpy.run_path(str(Path(__file__).with_name('audit-built.py')), run_name='__main__')
