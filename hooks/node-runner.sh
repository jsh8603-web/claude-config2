#!/bin/bash
# node-runner.sh — PATH에 nodejs가 없는 환경을 위한 래퍼
# 사용: bash node-runner.sh [node args...]
export PATH="/c/Program Files/nodejs:$PATH"
exec node "$@"
