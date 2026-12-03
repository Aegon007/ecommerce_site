# Freeflyice

A product catalog and inquiry site with a Node.js server, SQLite, and a private admin inbox. Visitors can browse product details and send general or product-specific inquiries. The frontend uses plain HTML, CSS, and JavaScript.

**Freeflyice 已上线。** 日常从 GitHub 更新代码，按 [更新已运行的网站](#update-existing-site) 操作。

新建或迁移到另一台 OCI 服务器，使用 [OCI 首次上线指南](docs/deployment-oci.md)。

## 本地启动

需要 **Node.js 22.13 或更高版本**和 npm。在项目根目录执行 `npm ci` 安装依赖。SQLite 随 Node.js 提供，项目首次启动时会创建数据库。

Windows 双击 `run.bat`，也可以在 PowerShell 执行：

```powershell
.\run.ps1
```

Linux 可在前台启动：

```sh
sh ./run.sh
```

打开 [产品展示](http://localhost:3000)、[询盘表单](http://localhost:3000/contact.html) 或 [管理员后台](http://localhost:3000/admin.html)。如果 3000 已占用，先停止旧服务，或在 `.env` 更换 `PORT`。

## 先在 Ubuntu 服务器上测试

这一步只需要 Windows 11 能通过 SSH 登录 Ubuntu 20.04。网站运行在服务器上，你在 Windows 浏览器里测试。域名、`.env` 和 Caddy 都可以等测试通过后再配置。

### 1. 从 Windows 登录并打开测试通道

在 **Windows PowerShell** 里运行下面的命令。把示例 IP、用户名和私钥路径换成平时登录服务器用的值。已有 SSH 登录命令时，给它加上 `-L 127.0.0.1:3300:127.0.0.1:3000` 即可。如果 `ssh` 命令找不到，在 Windows **可选功能**中安装 **OpenSSH 客户端**。[Windows OpenSSH 安装](https://learn.microsoft.com/en-us/windows-server/administration/openssh/openssh_install_firstuse) · [SSH 端口转发](https://man.openbsd.org/ssh#L)

```powershell
ssh -o ExitOnForwardFailure=yes -L 127.0.0.1:3300:127.0.0.1:3000 -i "C:\Users\你的用户名\Downloads\server-key.pem" ubuntu@203.0.113.10
```

这个 SSH 通道会把你电脑的 `3300` 端口接到服务器本机的 `3000` 端口。登录后继续在同一个窗口执行下面的 Linux 命令。

### 2. 确认服务器有 Node.js 和 npm

运行 `node -v` 和 `npm -v`。Node.js 负责运行网站后端，npm 负责安装项目依赖。已有 Node.js 22.13 或以上且 npm 能用，就可以直接做下一步。

<details>
<summary>还没装 Node.js 和 npm，展开看安装命令</summary>

在 Ubuntu 20.04 的 64 位服务器上，用 `apt` 安装 NodeSource 提供的 Node.js 24 LTS。该软件包包含 npm。下面也会安装下载代码和配置软件源所需的工具。[NodeSource 兼容列表](https://github.com/nodesource/distributions/blob/master/DEV_README.md#deb-supported-versions) · [NodeSource 软件源配置](https://github.com/nodesource/distributions/blob/master/scripts/deb/setup_24.x)

```bash
sudo apt update
sudo apt install -y ca-certificates curl gnupg git
```

```bash
sudo install -d -m 0755 /etc/apt/keyrings
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key \
  | sudo gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
sudo chmod 644 /etc/apt/keyrings/nodesource.gpg
printf 'deb [arch=%s signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main\n' "$(dpkg --print-architecture)" \
  | sudo tee /etc/apt/sources.list.d/nodesource.list > /dev/null
sudo apt update
sudo apt install -y nodejs
```

确认 `node` 显示 `v24.x.x`、`npm` 显示版本号、`command -v node` 显示 `/usr/bin/node`。最后一条检查内置 SQLite，成功时不会打印内容。

```bash
node --version
npm --version
command -v node
node --no-warnings -e "require('node:sqlite')"
```

</details>

### 3. 进入项目目录

已有代码时，直接进入现在的目录，例如 `cd /opt/ecommerce_site`。运行 `ls package.json run.sh`，能看到这两个文件就可以继续。`/opt` 是 Linux 上放额外安装的软件的一种常见选择。也可以用 `/srv/ecommerce_site` 或其他目录，后面的命令都在你实际的项目目录里执行。[Linux 目录约定](https://refspecs.linuxfoundation.org/FHS_3.0/fhs-3.0.html)

<details>
<summary>提示 Permission denied，怎么修？</summary>

在项目目录执行 `ls -ld .`，查看目录所有者。`sudo test -e .env || install ...` 中的 `sudo` 只作用于 `test`，创建文件的 `install` 仍由当前账号执行。这个项目的目录应由你用来部署的 SSH 账号管理，这样 npm 才能在里面安装依赖，后面也能创建 `.env`。

如果 `/opt/ecommerce_site` 确实是你要部署的项目，且当前目录归 `root` 或其他账号，执行下面一条，把这个目录交给当前 SSH 账号。

```bash
sudo chown "$(id -un):$(id -gn)" /opt/ecommerce_site
```

如果这是刚用 `sudo git clone` 下载的项目，且整个项目里的文件也都归 `root`，可以把下列命令用于这个新检出的项目目录。它会一并修正 `.git` 和项目内文件的所有者。

```bash
sudo chown -R --no-dereference "$(id -un):$(id -gn)" /opt/ecommerce_site
```

如果之前已经用 `sudo` 创建了普通文件 `.env`，在项目目录用 `sudo chown "$(id -un)" .env` 把它交给当前账号，再用 `nano .env` 编辑。首次测试可以先跳过创建 `.env`。

</details>

<details>
<summary>服务器上还没有代码，展开看下载步骤</summary>

先把最新代码推送到 GitHub。如果服务器还没有 `git`，运行 `sudo apt install git`。`sudo install -d` 创建目录并交给当前账号。`git clone` 最后的 `.` 表示克隆到当前目录。

```bash
sudo install -d -m 0755 -o "$(id -un)" -g "$(id -gn)" /opt/ecommerce_website
cd /opt/ecommerce_website
git clone https://github.com/Aegon007/ecommerce_site.git .
ls -l package.json deploy/deploy-linux.sh
```

如果用了另一个仓库，从仓库页面点 **Code → HTTPS** 复制地址。私有仓库可使用下面的部署密钥流程。

用一把只供此仓库读取的部署密钥。先在**服务器**上生成密钥。提示输入短语时，可以为此密钥设置密码；以后手动拉取代码时需要解锁它。

```bash
mkdir -p ~/.ssh
chmod 700 ~/.ssh
ssh-keygen -t ed25519 -C 'ecommerce-server-deploy' -f ~/.ssh/ecommerce_github
cat ~/.ssh/ecommerce_github.pub
```

复制 `cat` 显示的那一行公钥，到 GitHub 该仓库的 **Settings → Deploy keys → Add deploy key** 添加，**Allow write access** 保持未勾选。然后在服务器执行以下命令替代 HTTPS 克隆。第一次连接 GitHub 时，对照官方指纹再接受连接。[GitHub 部署密钥](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys) · [GitHub SSH 指纹](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints)

```bash
cd /opt/ecommerce_website
git clone -c core.sshCommand="ssh -i $HOME/.ssh/ecommerce_github -o IdentitiesOnly=yes" \
  git@github.com:Aegon007/ecommerce_site.git .
ls -l package.json deploy/deploy-linux.sh
```

</details>

### 4. 启动网站并在浏览器检查

在服务器的项目目录运行下面的命令。`npm ci` 安装依赖，成功后启动测试版。测试商品和询盘保存在 `data/preview.db`，此时提交询盘只会保存记录。

```bash
npm ci && HOST=127.0.0.1 PORT=3000 NODE_ENV=development APP_ORIGIN=http://127.0.0.1:3300 \
  DB_PATH=data/preview.db SEED_DEMO_DATA=true ADMIN_PASSWORD=123 \
  ENABLE_DEMO_CHECKOUT=false TRUST_PROXY=false SMTP_HOST= sh ./run.sh
```

终端看到 `Freeflyice: http://localhost:3000` 后，保持 SSH 窗口打开，在 **Windows 浏览器**访问 [网站首页](http://127.0.0.1:3300/)。用 `admin` / `123` 登录 [测试后台](http://127.0.0.1:3300/admin.html)，再到 [询盘页](http://127.0.0.1:3300/contact.html) 提交一条留言，确认它出现在后台的 **Inquiries**。如果这份测试数据库已经改过密码，使用改过的密码。

测试完成后，在 SSH 窗口按 **Ctrl+C** 停止网站，释放服务器的 `3000` 端口。

<a id="cloudflare-quick-preview"></a>

### 用 Cloudflare 临时链接测试

上面的测试命令让网站只监听服务器本机的 `127.0.0.1:3000`，所以通过公网 IP 直接打开网页或访问 `公网 IP:3000` 都连不到这个测试进程。想从浏览器直接打开一个 HTTPS 网址，可以让 Cloudflare Quick Tunnel 把流量转发到服务器本机。这个阶段可以先保留域名现有设置，服务器也无需开放网站端口。[Cloudflare Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)

这份预览命令用 `data/cloudflare-preview.db` 保存商品、图片、询盘和后台账号。准备接正式域名时，继续在同一个项目目录使用这份文件。

<details>
<summary>在 Ubuntu 20.04 上安装 cloudflared</summary>

下面添加 Cloudflare 面向 Ubuntu 20.04 的稳定软件源并安装客户端。已安装的用户也可用这个软件源更新，以使用 `--allowed-mail` 邮箱验证。[Cloudflare 软件源](https://pkg.cloudflare.com/index.html) · [受保护的 Quick Tunnel](https://developers.cloudflare.com/changelog/post/2026-10-02-protected-quick-tunnels/)

```bash
sudo install -d -m 0755 /usr/share/keyrings
curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg \
  | sudo tee /usr/share/keyrings/cloudflare-main.gpg > /dev/null
echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared focal main' \
  | sudo tee /etc/apt/sources.list.d/cloudflared.list > /dev/null
sudo apt update
sudo apt install cloudflared
```

</details>

1. 如果上面的 SSH 测试网站还在运行，先在原窗口按 **Ctrl+C**。然后在第一个 Ubuntu SSH 窗口启动临时隧道。把邮箱换成你能收验证码的地址，复制终端显示的 `https://…trycloudflare.com` 完整网址，保持窗口开着。

   ```bash
   cloudflared tunnel --url http://127.0.0.1:3000 --allowed-mail 'your-email@example.com'
   ```

2. 新开一个 SSH 窗口，进入项目目录并运行下面的命令。粘贴隧道给出的 HTTPS 地址。首次创建数据库时设置至少 12 个字符的后台密码，已有数据库时直接按 **Enter**，登录时照常用原密码。`APP_ORIGIN` 要与浏览器打开的地址一致。

   ```bash
   (
     npm ci &&
     IFS= read -r -p 'Cloudflare HTTPS URL: ' CF_PREVIEW_ORIGIN &&
     IFS= read -r -s -p 'Preview admin password: ' CF_PREVIEW_PASSWORD && printf '\n' &&
     HOST=127.0.0.1 PORT=3000 NODE_ENV=production APP_ORIGIN="$CF_PREVIEW_ORIGIN" \
       DB_PATH=data/cloudflare-preview.db SEED_DEMO_DATA=true ADMIN_PASSWORD="$CF_PREVIEW_PASSWORD" \
       ENABLE_DEMO_CHECKOUT=false TRUST_PROXY=false SMTP_HOST= sh ./run.sh
   )
   ```

3. 在浏览器打开临时网址，先收邮件验证码，再浏览网站。后台路径是 `/admin.html`，用户名是 `admin`。商品、图片、询盘和管理员密码都随 `DB_PATH` 指向的数据库保存。

临时网址在 `cloudflared` 停止后失效。重新启动隧道后，把新地址填给网站进程。若临时网址显示 `502`，先在 Ubuntu 执行 `curl -fsS http://127.0.0.1:3000/api/health`，确认网站进程已启动。[Cloudflare 隧道排查](https://developers.cloudflare.com/tunnel/troubleshooting/)

<a id="production-deploy"></a>
<a id="cloudflare-domain"></a>

## 首次部署

在新的 OCI Ubuntu 实例上部署，按 [OCI 首次上线指南](docs/deployment-oci.md) 操作。指南包含 Cloudflare 接入、手动安装 Caddy、公网端口检查和故障排查。

<a id="manual-linux-deploy"></a>

<details>
<summary>Docker Compose 部署（可选）</summary>

服务器已经装有 Docker 时，可以让 Compose 安装 Node 依赖并管理应用进程。使用同一份 `.env`，至少填写 `APP_ORIGIN` 和 `ADMIN_PASSWORD`，然后执行：

```sh
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 web
curl -fsS http://127.0.0.1:3000/api/health
```

默认 `docker-compose.yml` 将 Web 端口绑定在主机的 `127.0.0.1:3000`，可参考 [手动部署的第 3 步](docs/deployment-oci.md#manual-linux-deploy) 配置主机上的 Caddy。容器将数据库保存在 `ecommerce_data` 卷内。修改 `.env` 后执行 `docker compose up -d --force-recreate web`，让容器读取新配置。更新代码用 `docker compose up -d --build`。

如果已经使用 `docker-compose.prod.yml`，继续在命令中加 `-f docker-compose.prod.yml`，沿用原来的数据库卷和 Nginx。该文件里的 Nginx HTTPS 示例需要填入正式域名和证书路径。切换 Compose 文件会切换数据库卷，迁移前先备份。重启或更新时请保留数据库卷。

</details>

<a id="update-existing-site"></a>

## 更新已运行的网站（保留现有数据）

在 Windows 测试并把代码推送到 GitHub 的 `main`。然后 SSH 登录 OCI，进入 `apex-goods` 正在使用的项目目录。要查目录，运行 `systemctl show apex-goods -p WorkingDirectory --value`。

**服务器已有更新脚本时，每次只运行这条命令**。

```bash
bash deploy/update-linux.sh
```

请用平时部署的 SSH 账号运行。脚本需要管理服务时会调用 `sudo`。公开仓库用 HTTPS 克隆后可以匿名拉取。 [GitHub HTTPS 说明](https://docs.github.com/en/get-started/git-basics/about-remote-repositories)

<details>
<summary>第一次更新时，服务器上还没有 update-linux.sh</summary>

先确保包含脚本的代码已推送到 GitHub。在服务器的原项目目录执行下面的命令。它先从 `origin/main` 取出脚本，再由脚本备份和更新正在使用的代码。

```bash
(
  update_script=$(mktemp) || exit 1
  trap 'rm -f -- "$update_script"' EXIT
  git fetch --no-tags origin main &&
    git show FETCH_HEAD:deploy/update-linux.sh > "$update_script" &&
    bash "$update_script"
)
```

</details>

脚本会核对项目目录、`main` 分支和当前网站状态。它用当前进程实际打开的数据库进行 SQLite 在线备份，同时保存 `.env` 和旧提交号。备份目录在 `/var/lib/apex-goods/backups/`，每次路径会显示在终端。商品、上传的图片、询盘和管理员密码继续使用原数据库。

备份完成后，脚本短暂停止服务，只以快进方式更新代码。依赖文件有变化时重装依赖，然后启动服务，从服务器检查本机 `/api/health` 和 `APP_ORIGIN` 下的公网 HTTPS 健康接口。看到 `Local and public HTTPS checks passed` 后，可从 Windows 打开正式站，确认商品、图片和原管理员密码。 [Freeflyice 正式站](https://www.freeflyice.com/)

**失败时**，脚本会尝试恢复旧代码、旧依赖并启动旧版，终端会显示恢复结果和日志命令。回退发生在服务器上，修复有问题的提交并推送到 GitHub 后再运行更新。线上 SQLite 和 `.env` 保留原位，不自动还原备份，以保留更新期间已收到的询盘。未来如果有不兼容的数据库结构改动，需要先在数据库副本上验证旧版能否运行，再上线该版本。

<details>
<summary>第一次上线时改过服务器上的部署脚本</summary>

脚本发现工作区有修改会在停站前退出。用 `git status --short` 查看。若仅修改了 `deploy/deploy-linux.sh`，先用 `git diff -- deploy/deploy-linux.sh` 确认内容，再把这份修改保存到 Git 的暂存记录里。

```bash
git stash push -m "OCI 首次部署时的调整" -- deploy/deploy-linux.sh
git status --short
```

状态没有输出后再运行更新。以后可以用 `git stash show -p 'stash@{0}'` 的形式查看记录。

</details>

<details>
<summary>临时测试站更新：仍在终端启动，或仍用 Cloudflare 临时网址</summary>

先将代码推送到 GitHub。在运行网站的 SSH 窗口按 **Ctrl+C** 停止网站。若 `cloudflared` 仍在另一个窗口运行，可以让它继续开着，临时网址也继续使用。

进入原项目目录。以下按你之前使用的 `data/cloudflare-preview.db` 备份；如果实际使用的是 `data/preview.db` 等其他文件，把 `DB_PATH` 换成实际值。

```bash
cd /opt/ecommerce_site
backup_dir="$HOME/freeflyice-backups/before-update-$(date +%Y%m%d-%H%M%S)"
install -d -m 700 "$backup_dir" &&
  (umask 077; DB_PATH=data/cloudflare-preview.db node src/backup-db.js "$backup_dir/site.db") &&
  (test ! -f .env || install -m 600 .env "$backup_dir/.env")
```

看到备份成功、没有报错后，拉取代码并安装依赖：

```bash
git pull --ff-only && npm ci --omit=dev --ignore-scripts
```

成功后，用**原来的启动方式、数据库路径和网址**重新启动。Cloudflare 临时站可以用下面的命令，输入仍在运行的隧道网址；已有数据库无需再设置初始密码，也不再填充演示商品。

```bash
(
  IFS= read -r -p 'Cloudflare HTTPS URL: ' CF_PREVIEW_ORIGIN &&
  HOST=127.0.0.1 PORT=3000 NODE_ENV=production APP_ORIGIN="$CF_PREVIEW_ORIGIN" \
    DB_PATH=data/cloudflare-preview.db SEED_DEMO_DATA=false ENABLE_DEMO_CHECKOUT=false \
    TRUST_PROXY=false sh ./run.sh
)
```

同样将 `DB_PATH` 换成你实际在用的路径。若隧道也重启过，就输入隧道给出的新网址。网站启动后，在浏览器检查临时网址、商品图片和原管理员密码。

</details>

## 修改 Logo 和首页 Banner

以管理员身份打开 `/admin.html`，进入 **Appearance**。可以上传 Logo、替换首页首屏的 Banner 图片，并编辑 Banner 标题、说明、按钮文字、按钮链接和图片说明。按钮链接填写本站路径，例如 `/#catalog` 或 `/contact.html`。

选图后用滑块调整裁剪范围，再点 **Save appearance**，刷新网站即可看到效果。**Clear selection** 撤销本次选图，**Use default F logo / Use default banner photo** 恢复默认素材。**Reload saved settings** 会重新载入已保存的设置。

支持 JPG、PNG 和 WebP 原图，最多 10 MB。Logo 至少 128 × 128 像素，裁剪为 512 × 512 并保留透明背景。Banner 至少 800 × 500 像素，按 8:5 裁剪为 1,600 × 1,000。两者都保存在当前 SQLite 数据库中，随数据库一起备份。

## 更换商品图片

在 `/admin.html` 登录后，进入 **Product catalog**，新增商品或点击要更换图片的商品旁的 **Edit**。在 **Product image** 选取电脑里的照片，用缩放、水平和垂直滑块调整取景，确认预览后保存商品。点击 **Clear selection** 可撤销这次选图。

支持 JPG、PNG 和 WebP，单个原图最多 10 MB，至少 400 × 320 像素，每边最多 6,000 像素且总像素最多 2,400 万。封面按 5:4 裁剪，保存为 1,000 × 800 的 WebP。已有图片会显示在编辑框中，修改其他商品字段时可以直接保存。上传的图片随 SQLite 数据库一起备份。

## 管理员账号和安全

- 默认账号是 `admin`。新建开发数据库时可以用 `123`；生产模式会拒绝这个默认密码。`ADMIN_PASSWORD` 仅用于新数据库初始化，已有密码保存在数据库里。
- 登录后点击 **Change Password**，输入当前密码和两次新密码。新密码至少 12 个字符。更新后所有旧会话都会注销，请重新登录。
- 管理员会话用 `HttpOnly`、`SameSite=Strict` Cookie，生产环境额外使用 `Secure`。写入接口校验请求来源，登录、改密和公开询盘有限流。数据查询用绑定参数，动态列和排序从代码中的允许列表选取。页面通过内容安全策略限制脚本来源。
- 如果忘了密码，可以从服务器终端重置。下面在 Bash 中读取密码且不回显，再传给重置脚本。以运行应用的用户执行，避免数据库文件权限问题。

  ```bash
  IFS= read -r -s -p 'New admin password: ' NEW_ADMIN_PASSWORD
  printf '\n'
  printf '%s\n' "$NEW_ADMIN_PASSWORD" | sudo -u apex-goods node src/reset-admin-password.js
  unset NEW_ADMIN_PASSWORD
  ```

  Docker 部署时，将上面的 `sudo -u apex-goods node` 换成 `docker compose exec -T web node`，并使用部署时的 Compose 文件。重置会撤销全部管理员会话。

### 上线安全设置

<details>
<summary>Ubuntu 20.04 怎样继续获取系统安全更新？</summary>

Ubuntu 20.04 已结束常规安全维护。继续用这版系统对外运行网站时，可通过 Ubuntu Pro 的扩展安全维护（ESM）获取系统补丁。先运行 `pro status`。若找不到 `pro`，运行 `sudo apt update` 和 `sudo apt install ubuntu-advantage-tools`。

若显示尚未绑定，运行 `sudo pro attach`，在浏览器打开终端给出的网址，按提示绑定。再用 `pro status` 检查 `esm-infra` 和 `esm-apps`。对尚未启用的项目，分别运行 `sudo pro enable esm-infra` 或 `sudo pro enable esm-apps`。最后运行 `sudo apt update` 和 `sudo apt upgrade` 安装更新。[Ubuntu 20.04 支持周期](https://ubuntu.com/project/docs/release-team/list-of-releases/#expanded-security-maintenance) · [Ubuntu Pro 绑定步骤](https://ubuntu.com/pro-client/docs/en/docs/tutorials/basic_commands/)

</details>

1. **限制公网端口。** 在云安全组和服务器防火墙，只放行网站用的 `80/tcp`、`443/tcp`，以及从运维 IP 或 VPN 网段访问的 SSH。应用端口默认是 `3000`，绑定在 `127.0.0.1`。SSH 使用密钥和普通账号，确认另一条 SSH 会话能用密钥登录后，再关闭密码登录和 root 远程登录。[Ubuntu OpenSSH 配置](https://ubuntu.com/server/docs/how-to/security/openssh-server/)
2. **保护后台和账户。** 网站后台使用独立的强密码。为云平台、域名注册商和 Cloudflare 账户开启多因素认证。后台只供团队使用时，可用 Cloudflare Access 同时保护 `/admin.html` 和 `/api/admin/*`，只允许团队身份登录，并给身份提供商开启 MFA。[Cloudflare Access 路径设置](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/) · [Cloudflare 双重认证](https://developers.cloudflare.com/fundamentals/user-profiles/2fa/)
3. **减少垃圾请求和代理绕过。** 启用橙云和 **Full (strict)** 后，查看 Cloudflare WAF 的安全事件。遭遇集中尝试时，可对 `POST /api/admin/login` 或 `POST /api/inquiries` 添加针对性的限流规则，并复测正常询盘。若使用 WAF 或 Access 拦截请求，在确认 HTTPS、证书续期验证路径和管理访问正常后，可在源站安全组把网站端口进一步限制为 Cloudflare 的 IPv4、IPv6 网段，防止访客通过公网 IP 绕过代理。变更后复测网站、后台和询盘。[Cloudflare WAF](https://developers.cloudflare.com/waf/get-started/) · [保护源站](https://developers.cloudflare.com/fundamentals/security/protect-your-origin-server/)
4. **持续打补丁并备份。** 启用系统安全更新，定期更新 Node.js、Caddy 和 npm 依赖。将 `.env`、SMTP 密钥和 SQLite 备份存放在受限位置，把备份加密保存到另一台主机或私有存储，并定期试恢复。在 Cloudflare 安全事件里查看异常流量和限流命中，在服务日志里排查证书、启动和发信错误。[Ubuntu 自动安全更新](https://ubuntu.com/server/docs/how-to/software/automatic-updates/)

## 其他配置与备份

`.env` 从项目根目录自动读取。服务进程里已经设置的同名变量优先。

- `DB_PATH`: defaults to `data/ecommerce.db`, resolved relative to the project folder.
- `ENABLE_DEMO_CHECKOUT=false`: catalog and inquiries mode. The value `true` enables the legacy demo checkout routes for local testing, accessible directly at `/cart.html`.
- `SEED_DEMO_DATA=true`: fills a new, empty database with the example catalog, reviews, promo codes, and sample orders. Development does this by default. Production does not seed by default.
- `NODE_ENV=production`: when initializing a new production database, `ADMIN_PASSWORD` must be at least 12 characters.

数据库结构会随程序启动升级。上线后应定期备份并试恢复。直接部署可以用以下命令创建包含已提交 WAL 数据的一致性快照。输出路径应位于现有、仅运维账号可读的目录，并使用新的文件名。

```sh
sudo -u apex-goods node src/backup-db.js /var/lib/apex-goods/ecommerce-backup.db
```

也可以执行 `bash deploy/backup-db.sh`，适用于直接部署或 Docker，会在 `BACKUP_DIR`（默认 `~/backups`）生成压缩快照。把备份保存到服务器之外。恢复时先保留现有数据库与 WAL 文件，在独立目录解压备份并验证，再由停服后的实例切换到恢复文件。

<a id="inquiry-email"></a>

## 询盘邮件

在 `.env` 中填写发信服务提供的 SMTP 配置和你们的收件地址，保存后重启服务。下面以验证过发件域名的 Resend 为例，发件地址无需单独开通邮箱。生产密钥只放在服务器配置中。[Resend SMTP 配置](https://resend.com/docs/send-with-smtp)

```dotenv
INQUIRY_TO=sales@example.com
INQUIRY_FROM=inquiries@notify.example.com
SMTP_HOST=smtp.resend.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=resend
SMTP_PASS="替换成发信密钥"
```

如果服务商提供 `587` 端口，配置 `SMTP_SECURE=false`，应用会要求 STARTTLS。已有可信 SMTP 中继也可以同时省略 `SMTP_USER` 和 `SMTP_PASS`。

系统先把询盘保存到数据库，再尝试发信。收到邮件后可以直接回复客户。若发信失败，在后台 **Inquiries** 打开该条留言查看邮件状态，修好 SMTP 配置后点击 **Retry notification**。

配置完成后提交一次测试询盘，同时核对后台记录和业务邮箱是否收到邮件。

## 后续在线购物规划

目前先用现有 Node.js 网站运营 Freeflyice 的商品展示和询盘。待商品、价格、配送范围和收款方式明确后，再建设在线购买流程。当前的 `ENABLE_DEMO_CHECKOUT` 只用于演示下单，正式收款还需要接入支付通知、库存和售后流程。

如果后期主要销售标准商品，希望团队在统一后台处理商品规格、订单、支付和物流，可以优先评估 **WordPress + WooCommerce**。WordPress 提供内容管理，WooCommerce 提供商店功能，需要配置和实测支付、运费、税费和通知。[WooCommerce 开店流程](https://woocommerce.com/document/woocommerce-setup-wizard/)

| 方案 | 适合的后续需求 | 主要工作 |
| --- | --- | --- |
| 继续扩展当前 Node.js 网站 | 有定制报价、采购流程或业务系统集成，且有人持续开发 | 完成真实支付及回调校验、订单状态、库存、配送、退款、通知和运维 |
| WordPress + WooCommerce | 标准商品零售，希望更多功能通过后台和成熟插件维护 | 配置主题、商品规格、支付与物流，维护 WordPress 和插件更新，并迁移现有内容 |

采用 WooCommerce 时，可以按下面的阶段推进。

1. 整理正式的商品 SKU、规格、库存、价格、运费、销售地区和退款规则，确定支付服务。
2. 在独立测试环境搭建 WordPress + WooCommerce。WordPress 的标准部署需要 PHP 和 MySQL 或 MariaDB。[WordPress 环境要求](https://wordpress.org/about/requirements/)
3. 从当前 SQLite 导出商品和图片，将图片导入 WordPress 媒体库，再通过 WooCommerce 的 CSV 导入器迁移商品。询盘保留为可查询的历史记录，Logo、Banner 和页面内容迁入新主题。为新后台设置管理员账号和密码。[WooCommerce 商品及图片导入](https://woocommerce.com/document/product-csv-importer-exporter/)
4. 验证支付成功与失败、重复支付通知、库存、邮件、发货和退款。保留可用的商品网址，网址变化时配置跳转。确认测试通过后，再把正式域名切到新站，并保留旧站备份。

## Verification

```sh
node --test
```

The tests cover catalog and inquiry endpoints, email notification and retry, and the legacy demo checkout.

前端不需要构建。也可使用 `npm start`、`npm run dev` 和 `npm test`。测试数据库与运行数据隔离。

## Files

- `src/server.js`: routes, sessions, static serving, and admin operations.
- `src/commerce.js`: checkout validation, pricing, order creation, and product validation.
- `src/inquiries.js`: inquiry validation, storage, notification and inbox queries.
- `src/db.js`: SQLite schema, compatible migrations, and password hashing.
- `src/config.js`: `.env` and shared store configuration.
- `public/`: storefront and store manager.
- `test/store.test.js`: isolated regression tests.
- `.backups/before-improvements.zip`: original source, pages, launchers, README, and example configuration before this revision.

上线验收时，用正式域名登录后台、提交一条询盘，确认后台可查且业务邮箱实际收到通知。店铺当前以产品展示和询盘为主，演示下单路由默认关闭。
