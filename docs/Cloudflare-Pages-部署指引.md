# Cloudflare Pages 部署指引

> 适用于纯前端静态站点（Vite / Vue / React 等），零后端依赖的项目。
>
> 提供 **两种方式**：CLI 命令行（适合开发）和网页上传（适合国内网络环境）。

---

## 方式选择

| 方式 | 适合场景 | 需要命令行 | 需要科学上网 | 自动部署 |
|------|---------|-----------|------------|---------|
| **A. 网页上传** | 国内网络、不想装 CLI | 否 | 否 | 否 |
| **B. CLI 命令行** | 频繁手动更新 | 是 | 是 | 否 |
| **C. Git 连接自动部署** | 有 GitHub 仓库，代码推送自动上线 | 否（push 代码时） | 否 | **是** |

> 💡 **推荐路径**：先尝试方式 A（网页上传）验证项目可正常运行；确认后切换到方式 C（Git 连接），以后只需 `git push` 即可自动部署。

---

## 前置条件

| 项目            | 要求                                 |
| ------------- | ---------------------------------- |
| Node.js       | ≥ 18（推荐 20 / 22）                   |
| npm           | ≥ 9                                |
| Cloudflare 账号 | 已注册（https://dash.cloudflare.com） |

---

## 方式 A：网页上传（推荐国内用户）

> 全程只需浏览器，不需要安装任何工具，不需要命令行。

### A1. 构建项目（本地）

在项目根目录打开终端，执行：

```bash
npm install
npm run build
```

构建完成后，`dist/` 目录就是部署产物。

> 如果 `npm install` 很慢，加上国内镜像：
> ```bash
> npm install --registry=https://registry.npmmirror.com
> ```

### A2. 登录 Cloudflare Dashboard

1. 浏览器打开 https://dash.cloudflare.com
2. 输入邮箱和密码登录
3. 如果页面加载慢，可多刷新几次或使用代理

### A3. 创建 Pages 项目（首次）

1. 登录后，左侧菜单点击 **Workers & Pages**
2. 点击右上角 **创建** 按钮
3. 选择 **Pages** 标签页
4. 选择 **上传资产**（不是"连接到 Git"）
5. 项目名称填你的项目名，如 `vanmes2`
6. 点击 **保存并部署**

### A4. 上传构建产物

1. 进入刚创建的项目页面
2. 点击 **部署** 标签页
3. 点击 **创建部署**
4. 在"上传资产"页面，点击 **拖放文件** 或 **选择文件**
5. 选择本地 `dist/` 目录中的**所有文件和文件夹**（包括 `index.html`、`assets/` 等）
6. 等待上传完成（80 个文件约 30 秒）
7. 点击 **保存并部署**

### A5. 访问部署结果

部署完成后，页面会显示访问地址：

```
https://<项目名称>.pages.dev
```

### A6. 后续更新

代码修改后，重复 A1（构建）+ A4（上传）两步即可。

> 💡 也可以在项目页面直接拖拽 `dist` 文件夹到上传区域，更快捷。

> 🚀 **想要自动部署？** 跳转到 [方式 C：Git 连接自动部署](#方式-cgit-连接自动部署)。

---

## 方式 C：Git 连接自动部署（推荐）

> 代码推送到 GitHub 后，Cloudflare 自动构建并部署，无需手动操作。
> 前提：项目已推送到 GitHub 仓库。

### C1. 在 Cloudflare Dashboard 连接 Git 仓库

1. 登录 https://dash.cloudflare.com
2. **Workers & Pages** → **创建** → **Pages** 标签
3. 选择 **连接到 Git**（不是"上传资产"）
4. 授权 Cloudflare 访问你的 GitHub 账号（首次需要授权）
5. 选择仓库 `songjh3/vanmes2`
6. 配置构建设置：

| 配置项 | 值 |
|--------|-----|
| 生产分支 | `main` |
| 构建命令 | `npm run build` |
| 输出目录 | `dist` |

7. 点击 **保存并部署**

### C2. 验证自动部署

1. 推送一次代码到 GitHub：

```bash
git push origin main
```

2. 等待 1-2 分钟，Cloudflare 会自动拉取代码、构建、部署
3. 在 Cloudflare Dashboard → 项目 → **部署** 标签查看部署记录
4. 部署成功后访问 `https://<项目名称>.pages.dev`

### C3. 自动部署工作流程

```
本地修改代码 → git push origin main → Cloudflare 自动拉取
→ npm install → npm run build → 上传 dist/ → 部署完成
```

### C4. 构建失败排查

如果 Cloudflare Dashboard → 项目 → **部署** 标签显示构建失败：

1. 点击失败的部署记录，查看构建日志
2. 常见原因：
   - 构建命令错误（确认是 `npm run build`）
   - 输出目录错误（确认是 `dist`）
   - 依赖安装失败（检查 `package.json` 是否完整）
   - Node 版本不兼容（在项目根目录添加 `.nvmrc` 文件，指定 Node 版本）

示例 `.nvmrc` 文件：
```
22
```

### C5. 环境变量配置

如果项目需要环境变量（如 API 地址等）：

1. Cloudflare Dashboard → 项目 → **设置** → **环境变量**
2. 添加变量，格式：

| 变量名 | 值 |
|--------|-----|
| `VITE_API_BASE` | `https://api.example.com` |

3. 保存后，下次部署自动生效

> ⚠️ 环境变量在构建时注入，需要重新部署才能生效。

---

## 方式 D：CLI 命令行（适合频繁更新）

> 需要安装 wrangler CLI，适合自动化部署或频繁更新的场景。

### 一、安装 Wrangler CLI

### 方式 A：使用国内镜像（推荐，速度快）

```bash
# 淘宝镜像源安装
npm install -g wrangler --registry=https://registry.npmmirror.com
```

### 方式 B：使用默认源

```bash
npm install -g wrangler
```

### 方式 C：临时切换镜像

```bash
# 一行命令切换镜像并安装
npm install -g wrangler --registry=https://registry.npmmirror.com
```

验证安装：

```bash
wrangler --version
```

> ⚠️ Windows 环境下如果 `node` 命令找不到，用完整路径：
>
> ```bash
> cmd /c "set PATH=C:\Program Files\nodejs;%PATH% && npm install -g wrangler --registry=https://registry.npmmirror.com"
> ```

> 💡 如果 npm 本身也慢，可先配置全局镜像：
>
> ```bash
> npm config set registry https://registry.npmmirror.com
> ```

---

## 二、登录 Cloudflare

```bash
wrangler login
```

浏览器会自动打开 Cloudflare OAuth 授权页面，点击 **Allow** 即可。

验证登录状态：

```bash
wrangler whoami
```

输出示例：

```
 ⛅️ wrangler 4.171.0
────────────────────
Getting User settings...
You are logged in with account "你的邮箱's Account" (ID: xxxxx)
```

---

## 三、构建项目

在项目根目录执行：

```bash
npm install
npm run build
```

构建产物输出到 `dist/` 目录。

验证构建成功：

```bash
ls dist/
# 应看到 index.html、assets/ 等文件
```

---

## 四、创建 Pages 项目（首次部署）

```bash
wrangler pages project create <项目名称> --production-branch=main
```

示例：

```bash
wrangler pages project create vanmes2 --production-branch=main
```

输出示例：

```
✨ Successfully created the 'vanmes2' project. It will be available at https://vanmes2.pages.dev/ once you create your first deployment.
```

> 如果项目已存在，跳过此步，直接进入第五步。

---

## 五、部署静态文件

```bash
wrangler pages deploy dist --project-name=<项目名称> --branch=main
```

示例：

```bash
wrangler pages deploy dist --project-name=vanmes2 --branch=main
```

输出示例：

```
Uploading... (80/80)
✨ Success! Uploaded 80 files (5.21 sec)
🌎 Deploying...
✨ Deployment complete! Take a peek over at https://xxxxxxxx.vanmes2.pages.dev
```

部署成功后访问：

```
https://<项目名称>.pages.dev
```

---

## 六、后续更新部署

代码修改后，重复「构建 + 部署」两步即可：

```bash
npm run build
wrangler pages deploy dist --project-name=<项目名称> --branch=main
```

---

## 七、常用命令速查

| 操作      | 命令                                                             |
| ------- | -------------------------------------------------------------- |
| 登录      | `wrangler login`                                               |
| 查看账号    | `wrangler whoami`                                              |
| 创建项目    | `wrangler pages project create <名称> --production-branch=main`  |
| 部署      | `wrangler pages deploy dist --project-name=<名称> --branch=main` |
| 查看部署列表  | `wrangler pages deployments list --project-name=<名称>`          |
| 查看部署详情  | `wrangler pages deployments view <部署ID> --project-name=<名称>`   |
| 回滚到上一版本 | `wrangler pages deployments rollback --project-name=<名称>`      |
| 删除项目    | `wrangler pages project delete <名称>`                           |

---

## 八、常见问题

### 1. `wrangler` 命令找不到

Windows 下 PATH 未包含 npm 全局目录，用完整路径调用：

```bash
cmd /c "set PATH=C:\Program Files\nodejs;C:\Users\<用户名>\AppData\Roaming\npm;%PATH% && wrangler pages deploy dist --project-name=<名称> --branch=main"
```

### 2. Pages 项目不存在

先创建项目再部署：

```bash
wrangler pages project create <名称> --production-branch=main
wrangler pages deploy dist --project-name=<名称> --branch=main
```

### 3. 构建产物目录不是 `dist`

如果项目构建输出到其他目录（如 `build/`、`out/`），替换命令中的 `dist` 即可：

```bash
wrangler pages deploy build --project-name=<名称> --branch=main
```

### 4. 需要绑定自定义域名

在 Cloudflare Dashboard → Workers & Pages → 点击项目 → **自定义域** → 添加域名。DNS 记录需指向 Cloudflare。

### 5. 设置环境变量 / 路由规则

通过 Cloudflare Dashboard 配置，或使用 `wrangler pages project` 相关命令。

### 6. npm 下载慢 / 超时

切换到国内镜像源：

```bash
# 临时使用（单次命令）
npm install -g wrangler --registry=https://registry.npmmirror.com

# 永久切换（全局生效）
npm config set registry https://registry.npmmirror.com

# 恢复官方源
npm config set registry https://registry.npmjs.org
```

> 国内常用镜像源：
>
> - 淘宝：`https://registry.npmmirror.com`
> - 腾讯：`https://mirrors.cloud.tencent.com/npm/`
> - 华为：`https://repo.huaweicloud.com/repository/npm/`

---

## 九、完整流程示例（以 mes-demo 为例）

### 方式 C：Git 自动部署（推荐，一次配置终身受益）

```bash
# 1. 首次：在 Cloudflare Dashboard 连接 GitHub 仓库
#    Workers & Pages → 创建 → Pages → 连接到 Git
#    选择 songjh3/vanmes2，构建命令 npm run build，输出目录 dist

# 2. 之后：代码推送后自动部署，无需任何操作
git push origin main
```

### 方式 A：网页上传（国内网络）

```bash
# 1. 本地构建
cd C:\Users\song\WorkBuddy\2026-12-05-10-47-42\mes-demo
npm run build

# 2. 浏览器打开 https://dash.cloudflare.com
#    Workers & Pages → vanmes2 → 部署 → 创建部署
#    拖拽 dist/ 文件夹到上传区域 → 保存并部署
```

### 方式 D：CLI 命令行

```bash
# 0. 安装 wrangler（国内镜像）
npm install -g wrangler --registry=https://registry.npmmirror.com

# 1. 登录（只需一次）
wrangler login

# 2. 构建
cd C:\Users\song\WorkBuddy\2026-12-05-10-47-42\mes-demo
npm run build

# 3. 首次部署（创建项目 + 部署）
wrangler pages project create vanmes2 --production-branch=main
wrangler pages deploy dist --project-name=vanmes2 --branch=main

# 4. 后续更新（只需构建 + 部署）
npm run build
wrangler pages deploy dist --project-name=vanmes2 --branch=main
```

部署地址：<https://vanmes2.pages.dev>
