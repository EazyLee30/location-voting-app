# Location Based Voting App (基于地理位置的投票系统)

这是一个基于 Next.js + Prisma + Tailwind CSS 构建的投票应用。它限制用户只能在特定地理位置（GPS坐标）的指定半径内进行投票。

## 功能特点
- **创建投票**: 设置标题、选项、地理位置中心点和允许半径。
- **百度地图集成**: 使用百度地图 JS API (BMapGL) 选择位置。
- **位置验证**: 投票时自动获取用户 GPS 位置并计算距离，只有在范围内才允许投票。
- **坐标转换**: 内置 WGS84 (GPS) 转 BD09 (百度地图) 算法，确保距离计算准确。
- **实时反馈**: 显示用户距离目标的距离。

## 快速开始

### 1. 安装依赖
```bash
cd voting-app
npm install
```

### 2. 配置数据库
项目默认使用 SQLite (本地文件)。
```bash
npx prisma migrate dev --name init
```

### 3. 配置百度地图 API (必须)
为了让地图和位置选择功能正常工作，你需要去 [百度地图开放平台](https://lbsyun.baidu.com/) 申请 Web端 (JS API) 的 AK。

打开 `src/components/MapPicker.tsx` 文件，找到以下行并确认 Key：

```typescript
// .env
NEXT_PUBLIC_BAIDU_MAP_AK="YOUR_BAIDU_MAP_AK"
```

### 4. 启动开发服务器
```bash
npm run dev
```

访问 `http://localhost:3000` 即可使用。

## 技术栈
- **Frontend**: Next.js 15 (App Router), Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: SQLite (via Prisma ORM)
- **Map**: Baidu Map (百度地图) JS API GL
- **Utils**: Geolib (距离计算), 坐标转换算法
