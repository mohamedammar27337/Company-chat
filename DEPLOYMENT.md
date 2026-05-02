# دليل النشر على السيرفر (VPS)

## المتطلبات
- Ubuntu 22.04 / 24.04
- 2GB RAM كحد أدنى (4GB مستحسن)
- دومين مربوط بالـ IP

---

## الخطوة 1: إعداد السيرفر

```bash
# تحديث النظام
sudo apt update && sudo apt upgrade -y

# تثبيت الأدوات الأساسية
sudo apt install -y curl git ufw

# إعداد الجدار الناري
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

---

## الخطوة 2: تثبيت Docker

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker

# تثبيت Docker Compose
sudo apt install -y docker-compose-plugin
docker compose version  # للتأكد
```

---

## الخطوة 3: رفع الكود

```bash
# على السيرفر
git clone https://github.com/YOUR_USERNAME/teamchat.git
cd teamchat
```

---

## الخطوة 4: إعداد متغيرات البيئة

```bash
cd backend
cp .env.example .env
nano .env
```

عدّل هذه القيم بالبيانات الحقيقية:

```env
NODE_ENV=production
PORT=5000

MONGODB_URI=mongodb://mongo:27017/teamchat

JWT_SECRET=CHANGE_THIS_TO_RANDOM_64_CHAR_STRING
JWT_REFRESH_SECRET=CHANGE_THIS_TO_ANOTHER_RANDOM_64_CHAR_STRING

TWILIO_ACCOUNT_SID=ACxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=+1234567890

ADMIN_PHONE=+201XXXXXXXXX
ADMIN_NAME=Mohamed Ammar

FRONTEND_URL=https://yourdomain.com

# توليد مفاتيح VAPID:
# npx web-push generate-vapid-keys
VAPID_PUBLIC_KEY=your_vapid_public_key
VAPID_PRIVATE_KEY=your_vapid_private_key
VAPID_EMAIL=admin@yourdomain.com
```

```bash
cd ../frontend
cp .env.example .env.local
nano .env.local
```

```env
NEXT_PUBLIC_API_URL=https://yourdomain.com/api
NEXT_PUBLIC_SOCKET_URL=https://yourdomain.com
NEXT_PUBLIC_API_DOMAIN=https://yourdomain.com
```

---

## الخطوة 5: إعداد Nginx للدومين

```bash
# عدّل nginx.conf
nano nginx.conf
```

غيّر `server_name _;` إلى:
```nginx
server_name yourdomain.com www.yourdomain.com;
```

---

## الخطوة 6: SSL مع Let's Encrypt

```bash
# شغّل بدون SSL أول للتحقق
docker compose up -d

# تثبيت Certbot
sudo apt install -y certbot

# احصل على شهادة SSL
sudo certbot certonly --standalone -d yourdomain.com -d www.yourdomain.com

# أضف SSL لـ nginx.conf
```

أضف للـ nginx.conf:
```nginx
server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    # ... بقية الإعدادات
}
```

```bash
# تجديد تلقائي
sudo crontab -e
# أضف:
0 3 * * 1 certbot renew --quiet && docker compose restart nginx
```

---

## الخطوة 7: تشغيل المشروع

```bash
# Build وتشغيل كل الـ services
docker compose up -d --build

# تحقق أن كل شيء شغال
docker compose ps
docker compose logs -f backend
```

---

## الخطوة 8: التحقق من عمل كل شيء

```bash
# Health check
curl https://yourdomain.com/health

# تحقق من MongoDB
docker exec teamchat_mongo mongosh --eval "db.adminCommand('ping')"

# شوف الـ logs
docker compose logs --tail=50 backend
docker compose logs --tail=50 frontend
```

---

## أوامر مفيدة

```bash
# إيقاف المشروع
docker compose down

# تحديث الكود وإعادة البيلد
git pull
docker compose up -d --build

# عرض الـ logs في real-time
docker compose logs -f

# دخول لـ MongoDB
docker exec -it teamchat_mongo mongosh teamchat

# عمل backup للداتا
docker exec teamchat_mongo mongodump --db teamchat --out /data/backup
docker cp teamchat_mongo:/data/backup ./backup_$(date +%Y%m%d)

# تنظيف الـ Docker images القديمة
docker image prune -f
```

---

## Monitoring (اختياري)

```bash
# تثبيت htop لمراقبة الموارد
sudo apt install -y htop

# مراقبة استخدام الـ containers
docker stats

# ضبط حدود الذاكرة في docker-compose.yml
services:
  backend:
    mem_limit: 512m
  frontend:
    mem_limit: 512m
  mongo:
    mem_limit: 1g
```

---

## استكشاف الأخطاء

### المشكلة: Backend لا يبدأ
```bash
docker compose logs backend
# غالباً مشكلة في .env أو MongoDB
```

### المشكلة: WebSocket لا يتصل
```bash
# تأكد أن nginx.conf يحتوي على:
proxy_http_version 1.1;
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection "upgrade";
```

### المشكلة: رسائل OTP لا تصل
```bash
# تحقق من Twilio credentials في .env
# في dev mode يظهر الكود في logs:
docker compose logs backend | grep "OTP for"
```

### المشكلة: الصور لا تظهر
```bash
# تأكد أن uploads volume مربوط صح
docker volume inspect teamchat_uploads_data
```
