#!/data/data/com.termux/files/usr/bin/bash
cd "$(dirname "$0")"
PORT="${1:-8787}"
if [ ! -f "$HOME/.u1s1/config.json" ]; then
  echo "❌ 未找到 ~/.u1s1/config.json, 请先运行 ./u1s1-login.sh 完成设备授权登录"
  exit 1
fi
echo "[proxy] u1s1 签名代理启动中, 端口 $PORT"
echo "[proxy] 第三方工具请设: base_url=http://127.0.0.1:$PORT/v1  无需API KEY"
echo "[proxy] 按 Ctrl+C 停止。日志见下方。"
exec node u1s1-proxy.mjs "$PORT"
