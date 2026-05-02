# TeamChat — نظام التواصل الداخلي للفريق

نظام تواصل داخلي خاص لفريق يوتيوب، مبني بـ Node.js + Next.js + MongoDB + Socket.IO.

---

## 🗂️ هيكل المشروع

```
teamchat/
├── backend/                    # Node.js + Express API
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.js     # MongoDB connection
│   │   │   ├── seedAdmin.js    # Create admin on first run
│   │   │   └── socketHandlers.js # Full Socket.IO logic
│   │   ├── controllers/
│   │   │   ├── authController.js     # OTP + registration
│   │   │   ├── groupController.js    # Groups CRUD
│   │   │   ├── messageController.js  # Messages + reactions
│   │   │   ├── inviteController.js   # Invite links
│   │   │   └── adminController.js    # Admin panel
│   │   ├── middleware/
│   │   │   ├── auth.js          # JWT protect + role guard
│   │   │   ├── rateLimiter.js   # Rate limiting
│   │   │   ├── upload.js        # Multer + Sharp
│   │   │   ├── validators.js    # Input validation
│   │   │   └── errorHandler.js  # Global error handler
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   ├── OTP.js
│   │   │   ├── InviteLink.js
│   │   │   ├── Group.js
│   │   │   └── Message.js
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── groupRoutes.js
│   │   │   ├── inviteRoutes.js
│   │   │   ├── adminRoutes.js
│   │   │   └── userRoutes.js
│   │   ├── services/
│   │   │   └── smsService.js    # Twilio OTP
│   │   ├── utils/
│   │   │   ├── jwt.js
│   │   │   ├── logger.js
│   │   │   └── response.js
│   │   ├── app.js               # Express setup
│   │   └── server.js            # Entry point
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
├── frontend/                   # Next.js (Phase 3)
└── docker-compose.yml
```

---

## 🚀 تشغيل المشروع محلياً

### المتطلبات
- Node.js 20+
- MongoDB 7+ (أو Docker)
- حساب Twilio (لإرسال OTP)

### خطوات الإعداد

```bash
# 1. استنسخ المشروع
cd backend

# 2. انسخ ملف المتغيرات
cp .env.example .env

# 3. عدّل .env بالبيانات الصحيحة
# MONGODB_URI, JWT_SECRET, TWILIO_*, ADMIN_PHONE

# 4. ثبّت الحزم
npm install

# 5. شغّل في وضع التطوير
npm run dev
```

### تشغيل بـ Docker

```bash
# من مجلد teamchat/
docker compose up -d
```

---

## 🔑 API Endpoints

### Auth
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/auth/validate-invite/:token` | التحقق من رابط الدعوة |
| POST | `/api/auth/send-otp` | إرسال OTP |
| POST | `/api/auth/verify-otp` | التحقق من OTP |
| POST | `/api/auth/register` | إنشاء الحساب |
| POST | `/api/auth/refresh` | تجديد التوكن |
| POST | `/api/auth/logout` | تسجيل الخروج |
| GET | `/api/auth/me` | بيانات المستخدم الحالي |

### Groups
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/groups` | إنشاء مجموعة (أدمن) |
| GET | `/api/groups` | مجموعاتي |
| GET | `/api/groups/:id` | تفاصيل مجموعة |
| PATCH | `/api/groups/:id` | تعديل مجموعة (أدمن) |
| POST | `/api/groups/:id/members` | إضافة عضو (أدمن) |
| DELETE | `/api/groups/:id/members/:userId` | إزالة عضو (أدمن) |

### Messages
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/groups/:id/messages` | تحميل الرسائل |
| POST | `/api/groups/:id/messages` | إرسال رسالة |
| PATCH | `/api/groups/:id/messages/:msgId` | تعديل رسالة |
| DELETE | `/api/groups/:id/messages/:msgId` | حذف رسالة |
| POST | `/api/groups/:id/messages/:msgId/react` | رد فعل |
| POST | `/api/groups/:id/messages/seen` | تحديث القراءة |
| POST | `/api/groups/:id/messages/:msgId/pin` | تثبيت رسالة (أدمن) |
| GET | `/api/groups/:id/messages/search?q=` | بحث |

### Admin
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/admin/users` | قائمة المستخدمين |
| GET | `/api/admin/users/:id` | تفاصيل مستخدم |
| PATCH | `/api/admin/users/:id/status` | تغيير الحالة |
| GET | `/api/admin/analytics` | الإحصائيات |

### Invites
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/invites` | إنشاء رابط دعوة |
| GET | `/api/invites` | قائمة الروابط |
| DELETE | `/api/invites/:id` | إلغاء رابط |

---

## ⚡ Socket.IO Events

### Client → Server
| Event | Payload | Description |
|-------|---------|-------------|
| `group:join` | `{ groupId }` | دخول غرفة مجموعة |
| `typing:start` | `{ groupId }` | بدء الكتابة |
| `typing:stop` | `{ groupId }` | توقف الكتابة |
| `message:seen` | `{ groupId, messageIds }` | تحديث القراءة |
| `ping` | - | heartbeat |

### Server → Client
| Event | Payload | Description |
|-------|---------|-------------|
| `connected` | `{ userId, groups }` | تأكيد الاتصال |
| `message:new` | `{ message }` | رسالة جديدة |
| `message:edited` | `{ messageId, text }` | تعديل رسالة |
| `message:deleted` | `{ messageId }` | حذف رسالة |
| `message:reaction` | `{ messageId, reactions }` | رد فعل |
| `message:seen` | `{ userId, messageIds }` | تحديث القراءة |
| `message:pinned` | `{ messageId, isPinned }` | تثبيت/إلغاء |
| `typing:start` | `{ userId, fullName }` | مستخدم يكتب |
| `typing:stop` | `{ userId }` | توقف الكتابة |
| `user:online` | `{ userId }` | مستخدم أصبح متاحاً |
| `user:offline` | `{ userId, lastSeen }` | مستخدم غادر |
| `group:created` | `{ group }` | مجموعة جديدة |
| `group:updated` | `{ group }` | تحديث مجموعة |

---

## 🔐 الأمان

- JWT مع refresh tokens
- OTP SMS عبر Twilio (ينتهي بعد دقيقتين، 3 محاولات)
- Rate limiting على كل endpoint
- Helmet.js للحماية من هجمات الـ HTTP
- MongoDB sanitization لمنع injection
- Role-based access control (Admin / Member)
- File validation + Sharp لتحسين الصور
- Input validation على كل request

---

## 🌍 المتغيرات المطلوبة

| Variable | Description |
|----------|-------------|
| `MONGODB_URI` | رابط قاعدة البيانات |
| `JWT_SECRET` | مفتاح سري (32+ حرف) |
| `JWT_REFRESH_SECRET` | مفتاح refresh |
| `TWILIO_ACCOUNT_SID` | Twilio SID |
| `TWILIO_AUTH_TOKEN` | Twilio Token |
| `TWILIO_PHONE_NUMBER` | رقم Twilio |
| `ADMIN_PHONE` | رقم هاتف الأدمن (+201...) |
| `ADMIN_NAME` | اسم الأدمن |
| `FRONTEND_URL` | رابط الـ frontend |
