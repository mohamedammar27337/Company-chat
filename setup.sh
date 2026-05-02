#!/bin/bash
# ============================================================
# TeamChat — Setup Script
# ============================================================
set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}"
echo "╔══════════════════════════════════════╗"
echo "║        TeamChat Setup Script         ║"
echo "╚══════════════════════════════════════╝"
echo -e "${NC}"

# ── Backend setup ──────────────────────────────────────────
echo -e "${YELLOW}[1/4] إعداد الـ Backend...${NC}"
cd backend

if [ ! -f ".env" ]; then
  cp .env.example .env
  echo -e "${GREEN}✅ تم إنشاء ملف backend/.env — يرجى تعديله بالبيانات الصحيحة${NC}"
else
  echo "   ملف .env موجود بالفعل"
fi

npm install --silent
echo -e "${GREEN}✅ تم تثبيت حزم الـ Backend${NC}"

cd ..

# ── Frontend setup ─────────────────────────────────────────
echo -e "${YELLOW}[2/4] إعداد الـ Frontend...${NC}"
cd frontend

if [ ! -f ".env.local" ]; then
  cp .env.example .env.local
  echo -e "${GREEN}✅ تم إنشاء ملف frontend/.env.local${NC}"
else
  echo "   ملف .env.local موجود بالفعل"
fi

npm install --silent
echo -e "${GREEN}✅ تم تثبيت حزم الـ Frontend${NC}"

cd ..

# ── VAPID keys ─────────────────────────────────────────────
echo -e "${YELLOW}[3/4] توليد مفاتيح VAPID للإشعارات...${NC}"
VAPID_OUTPUT=$(cd backend && npx --yes web-push generate-vapid-keys 2>/dev/null || echo "SKIP")
if [ "$VAPID_OUTPUT" != "SKIP" ]; then
  echo "$VAPID_OUTPUT"
  echo -e "${YELLOW}   انسخ المفاتيح أعلاه وضعها في backend/.env${NC}"
fi

# ── Done ───────────────────────────────────────────────────
echo ""
echo -e "${YELLOW}[4/4] تعليمات التشغيل:${NC}"
echo ""
echo -e "${GREEN}📝 قبل التشغيل، عدّل الملفات التالية:${NC}"
echo "   • backend/.env  — MongoDB, Twilio, JWT, Admin phone"
echo "   • frontend/.env.local — API URLs"
echo ""
echo -e "${GREEN}🚀 تشغيل في وضع التطوير:${NC}"
echo "   Terminal 1: cd backend && npm run dev"
echo "   Terminal 2: cd frontend && npm run dev"
echo ""
echo -e "${GREEN}🐳 تشغيل بـ Docker:${NC}"
echo "   docker compose up -d"
echo ""
echo -e "${GREEN}🔗 الروابط:${NC}"
echo "   Frontend:  http://localhost:3000"
echo "   Backend:   http://localhost:5000"
echo "   Health:    http://localhost:5000/health"
echo ""
echo -e "${BLUE}✅ الإعداد مكتمل!${NC}"
