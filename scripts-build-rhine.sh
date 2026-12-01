#!/bin/bash
set -e
# 克隆并构建 RhineLabUI 终端，输出到 source/rhine
if [ ! -d .rhine-src ]; then
  git clone --depth 1 https://github.com/LBEILC/RhineLabUI .rhine-src
fi
cd .rhine-src
[ -d node_modules ] || npm ci
MSYS_NO_PATHCONV=1 RHINE_BASE="/rhine/" npm run build
cd ..
rm -rf source/rhine && mkdir -p source/rhine
cp -r .rhine-src/dist/* source/rhine/
echo "Rhine built -> source/rhine"
