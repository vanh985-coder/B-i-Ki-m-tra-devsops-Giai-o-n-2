# GD2 – n02 Việt Anh – Bài 1: Web/API/Database trên server chung

| Mục | Giá trị |
|---|---|
| Mã n | 02 |
| Compose project | `ai5gd2n02` |
| Host port | `127.0.0.1:18088` (chỉ local) |
| Thư mục | `/srv/ai5_gd2/n02_vietanh` |

## 1. Kiến trúc

```
client (trên server) ── 127.0.0.1:18088 ──> proxy (Nginx :80)
                                              ├─ /       -> trang tĩnh
                                              └─ /api/*  -> app:3000 (Node.js)
                                                              └─> db:5432 (PostgreSQL)
                                                                    └─ volume ai5gd2n02_dbdata
```

- Chỉ `proxy` publish port, bind `127.0.0.1`. `app` và `db` không có `ports`.
- App kết nối DB bằng service name `db` trong network nội bộ `backend`.
- Không dùng `container_name`; Compose tự đặt tên theo project.

## 2. Endpoint

| Endpoint | Ý nghĩa |
|---|---|
| `GET /api/health` | App còn sống → 200 |
| `GET /api/db-check` | Truy vấn được DB → 200, lỗi → 503 |
| `POST /api/notes` | Ghi 1 bản ghi |
| `GET /api/notes` | Đọc bản ghi |

## 3. Deploy lần đầu

```bash
cd /srv/ai5_gd2/n02_vietanh
cp .env.example .env
sed -i "s/CHANGE_ME/$(openssl rand -hex 16)/" .env
chmod 600 .env
./deploy.sh v1
docker compose -p ai5gd2n02 ps
```

## 4. Cập nhật / rollback

- Cập nhật: `./deploy.sh <tag>` → build image `ai5gd2n02-app:<tag>`, up, verify `/api/health` + `/api/db-check`.
- Verify lỗi → script tự rollback về tag trong `.last_good_tag`.
- Rollback tay: `APP_TAG=<tag_cũ> docker compose -p ai5gd2n02 up -d app`.

## 5. Quy tắc trên server chung

- Mọi lệnh compose đều có `-p ai5gd2n02`.
- KHÔNG: `docker system prune`, `docker volume prune`, `down -v`, sửa firewall/SSH, reboot.
- Dừng stack mà vẫn giữ dữ liệu: `docker compose -p ai5gd2n02 down` (không `-v`).

## 6. CI/CD (`.github/workflows/deploy.yml`)

- Trigger: push/PR vào `main`, chạy tay.
- `build-test`: syntax check → dựng stack tạm trên runner → curl health/db-check/notes → dọn.
- `deploy` (`needs: build-test`, chỉ push main): `concurrency` không cho deploy song song; SSH vào server chạy `deploy.sh` (có verify + rollback) rồi verify lại.
- Secrets: `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS` (đặt trong environment `production`).

## 7. Báo cáo: đã sửa gì – vì sao – kiểm chứng thế nào

| Đã sửa gì | Vì sao | Kiểm chứng |
|---|---|---|
| Port `127.0.0.1:18088:80` chỉ ở proxy | Đúng port được giao, không chiếm cổng public | `ss -ltnp \| grep 18088`, `docker compose ps` |
| DB không có `ports` | Không public DB | `docker compose -p ai5gd2n02 port db 5432` không trả về gì |
| `DB_HOST=db` | Kết nối bằng service name | `/api/db-check` trả 200 |
| Named volume `dbdata` | Dữ liệu không mất khi recreate | Ghi note → recreate app → note còn |
| Healthcheck + `depends_on: service_healthy` | App chỉ chạy khi DB sẵn sàng | `docker compose ps` cột STATUS (healthy) |
| `.env` ngoài git, `.env.example` trong git | Không lộ secret | `git status` không thấy `.env` |
| `deploy.sh` verify + rollback | Release có kiểm soát | Log `VERIFY OK` |

_(Ghi thêm lỗi gặp phải và cách sửa ở đây.)_
"# B-i-Ki-m-tra-devsops-Giai-o-n-2" 
