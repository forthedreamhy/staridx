# StarIdx

简体中文 ・ [English](README.en.md)

StarIdx 是一款自托管的私人网址导航。一个 Rust 可执行文件包含网页、图标和服务端，无需数据库、Node.js 或外部 CDN。适合个人主页、家庭服务器和 NAS。界面支持简体中文和英文。

![StarIdx 深色主题和网站卡片](docs/dashboard.webp)

## 用 Docker Compose 快速部署

[docker-compose.yml](docker-compose.yml) 默认从 GHCR 拉取 `ghcr.io/forthedreamhy/staridx:latest`。Docker 会自动选择 `linux/amd64` 或 `linux/arm64`。只需 Docker Engine 和 Compose v2，无需克隆仓库、创建 `.env` 或在本地编译。

首次部署时，在一个空目录中执行以下命令。

```sh
curl -fsSLO https://raw.githubusercontent.com/forthedreamhy/staridx/main/docker-compose.yml
docker compose pull
docker compose run --rm staridx set-password
docker compose up -d --wait
```

在交互提示中输入两次管理员密码，至少 15 个字符，最多 256 个 UTF-8 字节。推荐使用密码管理器生成独立的长密码。浏览器访问 `http://127.0.0.1:18181`，输入密码即可登录。

- [docker-compose.yml](docker-compose.yml) 默认只发布主机回环端口 **18181**，使用命名卷 `staridx-data`、只读根文件系统、非 root 用户和内置健康检查。
- 如果只想体验，可以在空数据卷上跳过设密步骤。体验模式使用公开示例，修改仅暂存于当前标签页，无法读写私人配置，也不会自动导入私人模式。请勿在体验模式填写敏感信息。
- 已经启动服务时，先停止服务再设置或重置密码。下列操作保留网址，重启会清除全部登录会话。

```sh
docker compose stop staridx
docker compose run --rm staridx set-password
docker compose up -d --wait
```

自动部署可用 `docker compose run --rm -T staridx set-password --stdin < /path/to/protected-file`。文件只放一行密码，限制读取权限并保存在项目和镜像外。不要在命令参数、Compose 文件或 Git 中填写密码。

### 更新镜像与锁定版本

[GitHub Actions](https://github.com/forthedreamhy/staridx/actions/workflows/docker.yml) 在每次推送到 `main` 后构建并测试两个架构的镜像，检查镜像清单后更新 `latest`。

已有部署请先备份数据，在原目录使用新版 Compose 文件，保留原项目名和数据卷。如果曾将 `STARIDX_IMAGE` 设为本地镜像，移除该设置即可切回默认的 GHCR 镜像。升级时执行以下命令，无需重新设密。

```sh
docker compose pull
docker compose up -d --wait
```

如需锁定版本，可在 Compose 文件旁的 `.env` 中设置 `STARIDX_IMAGE=ghcr.io/forthedreamhy/staridx:sha-<完整提交 SHA>`，将占位符替换为实际的 40 位提交 SHA。

### Linux amd64 离线安装

如果已有离线包，将镜像文件和 `docker-compose.yml` 放在同一目录。在该目录的 `.env` 中设置 `STARIDX_IMAGE=staridx:local`，让 Compose 使用离线包中的本地标签。

```sh
docker load -i staridx-docker-linux-amd64.tar.gz
docker compose run --rm staridx set-password
docker compose up -d --pull never --wait
```

## 局域网和公网访问

内外网切换决定**收藏卡片打开的地址**。要从其他设备访问导航页，请给 StarIdx 分配独立的 HTTPS 域名。用反向代理终止 TLS，保留原始 `Host`，只允许代理访问后端。不要直接把容器 HTTP 端口发布到公网。

例如，在 `docker-compose.yml` 同目录的 `.env` 中填写浏览器实际访问的 HTTPS 来源，使用非标准端口时包含端口号，不包含路径。

```dotenv
STARIDX_ORIGIN=https://nav.example.com
```

若 Caddy 运行在同一台主机上，可使用以下 Caddyfile。将示例域名替换为解析到该主机且能签发受信任证书的域名。

```caddyfile
nav.example.com {
    reverse_proxy 127.0.0.1:18181
}
```

执行 `docker compose up -d --wait` 使设置生效。设定后，私人 API 仅接受配置的来源，浏览器只通过 HTTPS 发送会话 Cookie。使用专用域名，避免在同一来源部署其他应用。代理应禁用 `/api/` 缓存，保护请求头与请求体，并设置访问限流。只在内网使用时也建议使用 HTTPS 或通过 SSH 隧道连接回环地址。

## 使用方法

- 用**外网 / 内网**菜单选择地址。每个网站可分别设置两个 HTTP(S) 地址。内网模式优先使用内网地址，缺省时使用外网地址。仅填内网地址的卡片在外网模式不可打开。“自建”里的主机名和端口是示例，请换成自己的服务地址。
- 按 `/` 聚焦**搜索框**，输入时即时筛选全部分类，按 `↓` 可直接定位到首个匹配结果，按 `Esc` 清空搜索。左侧菜单默认初始化谷歌、必应、百度与站内搜索，可点击**管理搜索引擎**或进入**设置**新增、编辑、排序或删除外部搜索引擎（支持 `{q}` / `%s` 占位符，站内搜索为内置项不可删除）。只有提交外部搜索时才把关键词发给搜索引擎。
- 点击分类栏右侧的 `+` 可直接新增分类，点击分类标题旁的铅笔可编辑当前分类，也可在**设置**中对分类排序和管理。
- 点击**添加网站**，或用卡片右上角的铅笔编辑、排序、移动和删除（外网网址省略协议时自动补全 `https://`，内网网址自动补全 `http://`）。可选图标库、文字、表情或本地图片。PNG、JPEG、WebP 上限 2 MiB，浏览器会将图片重绘为 96 × 96 PNG 后保存。服务端不会抓取网址或图标。
- 在**设置**中管理搜索引擎、分类、打开方式、界面语言及 JSON 备份导出/导入，也可点击顶栏按钮直接切换中英文和深浅色主题。语言默认随浏览器自动检测，也可通过 `STARIDX_LANG` 指定服务端默认语言。语言、主题、网络、当前所选搜索引擎和打开方式是当前浏览器偏好；私人模式的分类、网站与搜索引擎列表保存在服务器。
- 最多 24 个分类、500 个网站、20 个外部搜索引擎，整个配置最多 2 MiB。多设备同时编辑时，服务器会拒绝覆盖更新的版本，请刷新后重新编辑。

## 直接运行

推荐 Rust 1.101 和 Cargo，使用锁定依赖。切换工作目录时请使用同一个绝对数据路径。

```sh
cargo build --release --locked
./target/release/staridx set-password
./target/release/staridx
```

| 环境变量 | 独立运行默认值 | 用途 |
| --- | --- | --- |
| `STARIDX_LISTEN` | `127.0.0.1:18181` | 监听的 IP 和端口。容器内为 `0.0.0.0:18181` |
| `STARIDX_DATA` | `./data` | 可写数据目录。容器内为 `/data` |
| `STARIDX_ORIGIN` | 空 | 私人模式默认仅允许回环主机名和监听端口。配置时需要精确的 HTTPS 来源 |
| `STARIDX_LANG` | 空 | 可选默认语言（`zh` 或 `en`），用于首次初始化私人模式的默认书签及未手动选择时的界面语言 |

在相同环境下运行 `./target/release/staridx healthcheck` 检查服务，或请求 `GET /healthz`，预期返回 HTTP 200 和 `ok`。

## 鉴权、数据与备份

- 单管理员，无默认密码，无网页注册或重置入口。使用带独立随机盐的 Argon2id 哈希，内存 64 MiB、迭代 3 次、并行度 1。一次只做一个密码校验。全局 60 秒内最多尝试 6 次，成功后清零。建议为容器预留至少 128 MiB 内存。
- 登录后签发 256 位随机会话，Cookie 为 `HttpOnly`、`SameSite=Strict`。HTTPS 模式还使用 `Secure` 和 `__Host-` 前缀。会话只保存在内存，最多 8 个，30 分钟无 API 访问或累计 12 小时后过期。退出登录立即撤销本次会话。
- 私人配置的读写均由服务端鉴权。修改请求还要匹配 `Host`、`Origin` 和自定义请求头。浏览器启用严格的内容安全策略。静态资源和健康检查始终公开，**不要把私人网址写进 `web/defaults.json` 或 `web/defaults.en.json`**。
- 数据目录包含 `admin.phc`（密码哈希）和 `sites.json`（网址与图标）。网址以明文存放，使用受限权限和加密备份。备份或恢复时先停止服务，整体复制数据目录或命名卷，保持所有者和权限。不要执行 `docker compose down -v`，它会删除命名卷。
- 一个数据目录只运行一个实例。写入使用临时文件和原子替换。已有配置却缺少密码哈希时，服务会拒绝启动，需在本机重设密码。

## 开发与验证

```sh
cargo fmt --check
cargo clippy --locked --all-targets -- -D warnings
cargo test --locked
cargo build --release --locked
python3 tests/smoke.py
# 可选，需要 Python Playwright 和 Chromium
python3 tests/smoke.py --browser
```

集成测试在临时数据目录中运行，验证体验模式隔离、登录、来源检查、配置写入、版本冲突、重启和注销。浏览器测试还覆盖主题、搜索、内外网切换、分类和图标编辑。网页资源在编译时嵌入，改动 `web/` 后请重新构建。

界面图标采用 [Lucide](https://lucide.dev/)，许可见 [图标文件](web/icons.svg)。品牌图标来自 Iconify 收录的 Simple Icons 和 SVG Logos，各商标归其所有者所有。
