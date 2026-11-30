#!/bin/sh
# ساخت فایل نصبی قالب وردپرس: dist/sharjban-theme.zip
set -e
cd "$(dirname "$0")/.."
mkdir -p dist
rm -f dist/sharjban-theme.zip
(cd theme && zip -qr ../dist/sharjban-theme.zip sharjban -x '*.DS_Store')
ls -l dist/sharjban-theme.zip
