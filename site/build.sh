#!/usr/bin/env bash
# Cloudflare Pages build step: stamp script URLs with this deploy's commit so browsers
# never pair a new page with an old cached script (Cloudflare keeps scripts in browsers for hours).
set -e
v="${CF_PAGES_COMMIT_SHA:-$(date +%s)}"
v="${v:0:8}"
sed -i -E "s#(src=\"/assets/[a-z]+\.js)(\?v=[0-9a-zA-Z]+)?\"#\1?v=$v\"#g" public/index.html public/admin.html
grep -o 'assets/settings.js?v=[0-9a-zA-Z]*' public/index.html
