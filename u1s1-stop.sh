#!/data/data/com.termux/files/usr/bin/bash
if pkill -f "node .*u1s1-proxy\.mjs" 2>/dev/null; then
  echo "[stop] 已停止 u1s1 签名代理"
else
  echo "[stop] 没有运行中的 u1s1 签名代理"
fi
