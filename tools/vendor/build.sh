#!/bin/sh
# Rebuild rebuild/vendor/three.js. Needs Node: npm i three esbuild
set -e
cd "$(dirname "$0")"
npx esbuild three-entry.js --bundle --minify --format=esm --legal-comments=eof --outfile=../../rebuild/vendor/three.js
