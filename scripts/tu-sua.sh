#!/bin/bash
# Chạy trên hosting: bash ~/triduc-app/current/tu-sua.sh (deploy.yml đặt file này vào current/).
# Tự sửa giới hạn luồng cho pm.ytetriduc.vn: ghi lại node-lite, sửa .htaccess, restart, kiểm tra.
APP=/home/zfsaojhkhosting/triduc-app
HT=/home/zfsaojhkhosting/domains/pm.ytetriduc.vn/.htaccess
LOG=$APP/stderr.log

echo "== 1. Ghi lại node-lite"
printf '%s\n' '#!/bin/sh' 'export UV_THREADPOOL_SIZE=1' 'exec /opt/alt/alt-nodejs22/root/usr/bin/node --v8-pool-size=1 "$@"' > "$APP/node-lite.tmp"
chmod 755 "$APP/node-lite.tmp" && mv -f "$APP/node-lite.tmp" "$APP/node-lite" && echo "   OK"

echo "== 2. Kiểm tra .htaccess (sao lưu: .htaccess.bak-tusua)"
touch "$HT"; cp -p "$HT" "$HT.bak-tusua"
while IFS='|' read -r key line; do
  [ -n "$key" ] || continue
  if grep -qxF "$line" "$HT"; then echo "   OK    $line"
  elif grep -qE "^[[:space:]]*$key[[:space:]]" "$HT"; then
    esc=$(printf '%s' "$line" | sed 's/[&|\]/\&/g'); sed -i -E "s|^[[:space:]]*$key[[:space:]].*$|$esc|" "$HT"; echo "   SỬA   $line"
  elif grep -q "CLOUDLINUX PASSENGER CONFIGURATION END" "$HT"; then
    sed -i "/CLOUDLINUX PASSENGER CONFIGURATION END/i $line" "$HT"; echo "   THÊM  $line"
  else printf '%s\n' "$line" >> "$HT"; echo "   THÊM  $line"; fi
done <<'LIST'
PassengerAppRoot|PassengerAppRoot "/home/zfsaojhkhosting/triduc-app"
PassengerBaseURI|PassengerBaseURI "/"
PassengerNodejs|PassengerNodejs "/home/zfsaojhkhosting/triduc-app/node-lite"
PassengerAppType|PassengerAppType node
PassengerStartupFile|PassengerStartupFile current/server.js
PassengerMaxInstancesPerApp|PassengerMaxInstancesPerApp 1
PassengerMinInstances|PassengerMinInstances 1
LIST

echo "== 3. Restart app"
MARK=$({ wc -l < "$LOG"; } 2>/dev/null || echo 0)
mkdir -p "$APP/tmp" && touch "$APP/tmp/restart.txt" && echo "   Đã restart, đợi 10 giây..."
sleep 10

echo "== 4. Kiểm tra"
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 --resolve pm.ytetriduc.vn:443:127.0.0.1 https://pm.ytetriduc.vn/dang-nhap)
echo "   Trang đăng nhập: $code"
NOW=$({ wc -l < "$LOG"; } 2>/dev/null || echo 0); [ "$NOW" -ge "$MARK" ] || MARK=0
if tail -n +"$((MARK + 1))" "$LOG" 2>/dev/null | tail -n 50 | grep -q uv_thread_create; then
  echo "   LỖI: Hết hạn mức processes (uv_thread_create) -> nhờ iNET kiểm tra tiến trình"
elif [ "$code" = "200" ]; then
  echo "   TỐT: app chạy bình thường, không có lỗi luồng mới"
else
  echo "   CHƯA ỔN: trang trả $code, chạy lại lệnh sau 1 phút hoặc gửi kết quả này cho kỹ thuật"
fi
