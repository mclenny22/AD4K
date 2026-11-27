#!/usr/bin/env python3
"""Run the integrated AD4K site or its local placeholder preview."""
import argparse

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', action='store_true', help='Serve the website with placeholder content')
    if parser.parse_args().preview:
        from cms.preview import run
    else:
        from cms.server import run
    run()
