#!/data/data/com.termux/files/usr/bin/bash
PORT="${1:-8787}"
if ! pgrep -f "u1s1-proxy.mjs" >/dev/null 2>&1; then
  echo "⚠ 签名代理没在跑, 先启动: cd ~/u1s1-proxy && setsid node u1s1-proxy.mjs $PORT >proxy.log 2>&1 </dev/null &"
  exit 1
fi
curl -sS -m 15 "http://127.0.0.1:$PORT/v1/me" | node -e '
let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{
try{const j=JSON.parse(s);
console.log("账号:     "+j.email);
console.log("今日免费: $"+Number(j.daily_free_remaining_usd??0).toFixed(4)+" / $"+Number(j.daily_free_usd??0));
console.log("总可用:   $"+Number(j.remaining_usd??0).toFixed(4));
console.log("本月已花: $"+Number(j.mtd_usd??0).toFixed(4));
if(!j.packages||!j.packages.length){console.log("用量包:   (无)");}
else for(const p of j.packages)
  console.log("  - "+p.note+"\n    剩余 "+Number(p.remaining).toLocaleString()+" token · 到期 "+String(p.expires_at||"?").slice(0,10));
if(j.free_claim)console.log("可领取:   "+j.free_claim+" (去 dashboard 领取)");
}catch(e){console.log("查询失败: "+s.slice(0,150))}})'
