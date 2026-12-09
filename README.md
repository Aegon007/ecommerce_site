# Freeflyice

A product catalog and inquiry site with a Node.js server, SQLite, and a private admin inbox. Visitors can browse product details and send general or product-specific inquiries. The frontend uses plain HTML, CSS, and JavaScript.

**Freeflyice 已上线。** 日常从 GitHub 更新代码，按 [更新已运行的网站](#update-existing-site) 操作。

新建或迁移到另一台 OCI 服务器，使用 [OCI 首次上线指南](docs/deployment-oci.md)。

配置客户询盘的邮件通知，按 [Resend 邮件配置指南](#inquiry-email) 从注册账号开始操作。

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

请用平时部署的 SSH 账号操作。仓库当前已设为 Public，服务器可通过 HTTPS 拉取代码。第一次使用更新脚本按下面的第 1–3 步完成，之后使用本节末尾的一条更新命令。

### 这次已经手动执行了 git pull，接着怎么做

`git pull` 把新版代码写入项目目录，运行中的 Node.js 服务需要重启才能加载新版后端。这次先安装与新版锁文件对应的依赖，再启动服务并检查健康接口。以下命令会在安装依赖期间短暂停站。

```bash
cd ~/ecommerce_site &&
  sudo systemctl stop apex-goods &&
  npm ci --omit=dev --ignore-scripts &&
  sudo systemctl start apex-goods &&
  curl -fsS http://127.0.0.1:3000/api/health
```

接口返回 `"status":"healthy"` 后，在浏览器按 **Ctrl+F5** 刷新网站，用原密码检查后台和商品图片。服务器的 `.env` 和数据库继续沿用。若依赖安装报错，修复报错后重新执行上面的命令。若启动报错，用 `sudo journalctl -u apex-goods -n 100 --no-pager` 查看日志。端口使用线上 `PORT` 的实际值，默认是 `3000`。

### 更新后仍显示旧版，或出现 403

**先确认版本和服务目录。** 在服务器的原项目目录执行：

```bash
pwd
git log -1 --oneline
git status --short
systemctl show apex-goods -p WorkingDirectory -p User -p MainPID
curl -sS -o /dev/null -w 'local HTTP %{http_code}\n' http://127.0.0.1:3000/
curl -sS -o /dev/null -w 'public HTTP %{http_code}\n' https://www.freeflyice.com/
```

`git log` 的提交号应与 GitHub 上本次推送的提交一致，`WorkingDirectory` 应与当前项目一致。端口和域名按实际配置替换。如果刚手动 `git pull`，仍需按上一节安装依赖并重启；更新脚本提示 `Already up to date` 时不会重启服务。

**提交正确、网页返回 200，但样式还是旧版：检查缓存。**

```bash
sha256sum public/css/storefront.css
curl -fsS http://127.0.0.1:3000/css/storefront.css | sha256sum
curl -fsS https://www.freeflyice.com/css/storefront.css | sha256sum
curl -sSI http://127.0.0.1:3000/css/storefront.css
curl -sSI https://www.freeflyice.com/css/storefront.css
```

三行 SHA256 相同，表示这次检查时磁盘、本机和公网返回了同一份 CSS；浏览器还可能留着之前的版本。先按 **Ctrl+F5**，或用无痕窗口检查。`Cache-Control: max-age=14400` 表示浏览器可以直接沿用缓存 4 小时。本站的 HTML、CSS、JS 已设置 `Cache-Control: no-cache`，要求再次使用前向服务器确认；如果本机显示 `no-cache`、公网却显示 `max-age=14400`，需要检查 Cloudflare 的缓存设置。

在 Cloudflare 按以下顺序设置：

1. 进入 **freeflyice.com → Caching → Configuration**。
2. 将 **Browser Cache TTL** 设为 **Respect Existing Headers（遵循现有响应头）**。若自己添加过 Cache Rules，也检查是否有规则覆盖 Browser TTL，改为遵循源站响应头。[Cloudflare 官方说明](https://developers.cloudflare.com/cache/how-to/edge-browser-cache-ttl/set-browser-ttl/)
3. 在同一页的 **Purge Cache → Custom Purge → URL** 清理本次变更的文件。例如样式更新时填写 `https://www.freeflyice.com/css/styles.css` 和 `https://www.freeflyice.com/css/storefront.css`；页脚功能也更新时加入 `https://www.freeflyice.com/js/site-settings.js`。[按 URL 清理缓存](https://developers.cloudflare.com/cache/how-to/purge-cache/purge-by-single-file/)
4. 回到 Windows 浏览器按 **Ctrl+F5**。Cloudflare 清理的是 CDN 缓存，不会删除访客浏览器里已经保存的文件。

**如果是 403 或更新失败，保留脚本最后的输出，再看服务日志：**

```bash
sudo journalctl -u apex-goods -n 80 --no-pager
sudo journalctl -u caddy -n 50 --no-pager
```

本机正常、公网 403 时，继续检查 Caddy 日志和 Cloudflare 的安全事件；本机也异常时，先排查网站服务。旧更新脚本曾将 `umask 077` 同时用于 Git 和 npm，新写入的代码可能无法被 `apex-goods` 账号读取。修正版只对代码拉取、依赖安装和代码回退使用 `umask 022`，备份仍使用受限权限，并增加首页、CSS、JS 的实际下载检查。仅凭 403 状态码不能确定是这个权限问题。

本次修复需要先在 Windows 提交并推送，然后用下文第 3 步的“下载临时更新脚本，再运行它”加载修正版；直接运行服务器上的旧脚本，不会先把自己升级为修正版。更新失败时也不要反复 `git pull`，先根据输出判断是否已经回退及失败的位置。

### 1. 在 Windows 推送代码，在 Ubuntu 进入原项目

在 GitHub Desktop 提交修改并点 **Push origin**，确认 GitHub 仓库的 `main` 分支能看到 `deploy/update-linux.sh`。然后 SSH 登录 Ubuntu。你当前的目录是 `~/ecommerce_site`，执行下面两条。

```bash
cd ~/ecommerce_site
systemctl show apex-goods -p WorkingDirectory --value
```

服务输出的目录应与当前项目一致。若不同，进入服务显示的实际目录，后续命令都在那个目录执行。

### 2. 确认服务器可以读取 GitHub

当前使用公开仓库的 HTTPS 地址时，执行下面的命令。成功会显示提交号和 `refs/heads/main`。

```bash
git ls-remote --exit-code origin refs/heads/main
```

成功后继续第 3 步。

<details>
<summary>以后改为私有仓库时，可配置只读 SSH 部署密钥</summary>

若 `git pull` 或 `git fetch` 提示 `Password authentication is not supported`，说明 GitHub 没有接受这次 HTTPS 认证。GitHub 的 Git 操作已停用账号密码，HTTPS 需要 Token 等凭证。下面给服务器配置一把只读的 SSH 部署密钥，以后更新直接使用它。 [GitHub 认证说明](https://docs.github.com/en/get-started/git-basics/about-remote-repositories)

**在 Ubuntu 生成密钥并显示公钥。** 以下命令会沿用同名的已有私钥，首次生成使用空口令，供更新脚本读取。私钥由当前 Linux 账号保管。

```bash
install -d -m 700 "$HOME/.ssh" &&
  (test -f "$HOME/.ssh/ecommerce_github" ||
    ssh-keygen -t ed25519 -C 'freeflyice-server-deploy' -f "$HOME/.ssh/ecommerce_github" -N '') &&
  chmod 600 "$HOME/.ssh/ecommerce_github" &&
  cat "$HOME/.ssh/ecommerce_github.pub"
```

**在 Windows 浏览器添加公钥。** 打开 GitHub 的 `Aegon007/ecommerce_site` 仓库，依次进入 **Settings → Deploy keys → Add deploy key**。Title 填 `OCI Freeflyice`，Key 粘贴上一条命令显示的完整 `ssh-ed25519 ...` 公钥，**Allow write access 保持未勾选**，再保存。复制的是 `.pub` 公钥文件的内容。 [GitHub 部署密钥说明](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys)

**回 Ubuntu，将当前仓库连接方式改为 SSH，并测试读取。**

```bash
git config --local core.sshCommand "ssh -i '$HOME/.ssh/ecommerce_github' -o IdentitiesOnly=yes" &&
  git remote set-url origin git@github.com:Aegon007/ecommerce_site.git &&
  git ls-remote --exit-code origin refs/heads/main
```

首次连接可能询问是否信任 `github.com`。若显示的是 Ed25519 指纹，应与 `SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU` 一致，核对后输入 `yes`。成功时会输出一行提交号和 `refs/heads/main`。看到 `Permission denied (publickey)` 时，先确认公钥添加在这个仓库的 Deploy keys 中。 [GitHub 官方 SSH 指纹](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints)

</details>

### 3. 下载临时更新脚本，再运行它

GitHub 读取测试成功后，在同一个项目目录执行下面这一整段。这里的顺序是先用系统自带的 Git 下载代码对象，再用 `git show` 把其中的脚本提取到临时文件，最后由 Bash 执行这个临时文件。此时即使项目目录里还没有 `deploy/update-linux.sh`，也可以启动更新。

```bash
(
  set -e
  update_script=$(mktemp)
  trap 'rm -f -- "$update_script"' EXIT

  git fetch --no-tags origin main
  git show FETCH_HEAD:deploy/update-linux.sh > "$update_script"
  test -s "$update_script"
  bash "$update_script"
)
```

其中 `git fetch` 将远端提交下载到 Git 的内部存储，`git show` 将脚本写到临时文件。执行 `bash "$update_script"` 后，脚本才开始检查项目和备份数据。如果提示 `deploy/update-linux.sh` 在远端提交中不存在，先回到第 1 步确认包含脚本的提交已推送到 `main`。

脚本会核对项目目录、`main` 分支和当前网站状态。它用当前进程实际打开的数据库进行 SQLite 在线备份，同时保存 `.env` 和旧提交号。备份目录在 `/var/lib/apex-goods/backups/`，每次路径会显示在终端。商品、上传的图片、询盘和管理员密码继续使用原数据库。

备份完成后，脚本短暂停止服务，只以快进方式更新代码。依赖文件有变化时重装依赖，然后启动服务，从服务器检查本机 `/api/health` 和 `APP_ORIGIN` 下的公网 HTTPS 健康接口，并实际下载首页、CSS 和页脚 JavaScript，检查它们能否访问。看到 `Local and public HTTPS checks passed` 后，可从 Windows 打开正式站，确认商品、图片和原管理员密码。访问检查不等于已清除浏览器缓存；样式仍旧时按上面的缓存步骤处理。 [Freeflyice 正式站](https://www.freeflyice.com/)

**失败时**，脚本会尝试恢复旧代码、旧依赖并启动旧版，终端会显示恢复结果和日志命令。回退发生在服务器上，修复有问题的提交并推送到 GitHub 后再运行更新。线上 SQLite 和 `.env` 保留原位，不自动还原备份，以保留更新期间已收到的询盘。未来如果有不兼容的数据库结构改动，需要先在数据库副本上验证旧版能否运行，再上线该版本。

### 以后每次更新

在 Windows 提交并推送到 `main` 后，SSH 登录 Ubuntu，进入同一项目目录，直接运行下面的脚本，由它完成备份、拉取和重启。脚本需要管理服务时会调用 `sudo`。

```bash
bash deploy/update-linux.sh
```

你的 OCI 实例可以免密码执行所需的 `sudo` 命令，更新脚本直接沿用这些权限。脚本已移除独立的 `sudo -v` 身份验证步骤，服务管理、读取运行进程配置和以网站账号备份等实际操作仍使用 `sudo`。

如果服务器上的旧版更新脚本还卡在 `sudo -v`，先将修正版推送到 GitHub，再执行上面第 3 步的整段“下载临时更新脚本，再运行它”命令。这样会先从 GitHub 取出新版脚本，再由新版执行备份、更新和重启。

如果你已经在服务器上手动修改过旧更新脚本，先按下面“第一次上线时改过服务器上的部署脚本”的方法查看和保存本地修改，将命令末尾的文件路径换成 `deploy/update-linux.sh`，再运行临时新版脚本。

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

## 在后台管理首页和底部信息

以管理员身份打开 `/admin.html`，进入 **Website settings**。在同一页可以管理下面的内容。

- **Logo 和轮播图。** 保留原来的 Logo 和第一张 Banner，另有两张可选图片，最多三张。选图后调整裁剪范围，填写图片说明。首页支持前后切换和暂停，手机上也可以操作。
- **Banner 展示。** 首页 Banner 只展示产品图片，不再叠加标题、说明卡片或 Browse products 按钮。后台可上传轮播图片及填写图片描述；多张图片仍支持切换和暂停。
- **Contact details。** 保存联系邮箱、电话、地址、WhatsApp 号码。页脚显示询盘入口，以及已填写的电话和 WhatsApp；邮箱和地址不在页脚显示。WhatsApp 填国家区号和数字，可以以 `+` 开头。留空的电话或 WhatsApp 在前台隐藏。
- **Newsletter & footer / Payment。** 编辑订阅区域的标题、说明、页脚附注。订阅标题和说明留空时使用默认文案。Payment 是 Social 左侧的独立一列；支付名称每行一个，未设置或清空时默认显示 PayPal、Alipay、Lianlian。三种支付方式各有二维码上传框。选择图片并调整正方形裁剪，点 **Save website settings** 后，访客点击对应名称或图标会在弹窗中看到二维码。勾选 **Remove … QR code** 并保存即可删除，未上传时弹窗会提示访客联系你。其他自定义支付名称仍会显示，但没有对应上传框。
- **About Freeflyice links / Social links。** 点 Add 添加名称和链接，Move up 调整顺序，Remove 移除。社媒使用完整的 `https://...` 地址，留空链接时只展示平台名称。页脚菜单支持本站路径。默认提供参考图中的五个 About 菜单和五个社媒名称，已保存的自定义菜单继续使用原来的值。
- **Our story / Refund/Return Policy / Frequently asked questions。** 编辑关于我们、退换政策和常见问题。内置页面分别是 `/info.html?page=about`、`/info.html?page=returns`、`/info.html?page=faq`，支持文本与换行。默认的 Track Your Order 菜单打开联系表单，供客户咨询订单。

完成后点击 **Save website settings**，刷新前台确认。**Clear selection** 撤销本次选图，默认素材或 Remove slide 的复选框会在保存时重置相应图片。**Reload saved settings** 重新载入已保存的配置。

**默认占位与实际配置：** 未配置的 About、Payment、Social 列先显示默认名称；旧数据库里已经保存的空列表也适用。Social 的默认名称没有外部链接，Payment 没有默认收款二维码。后台修改并点击保存后，自定义内容存入当前服务器数据库，刷新或更新代码后仍会保留；清空整列列表并保存会恢复默认占位。联系方式留空时继续隐藏，不生成示例邮箱或电话号码。读取默认占位本身不会修改数据库。

图片支持 JPG、PNG 和 WebP 原图，每张最多 10 MB。Logo 和付款二维码至少 128 × 128 像素，裁剪为 512 × 512 并无损保存；Banner 至少 800 × 500 像素，按 8:5 裁剪为 1,600 × 1,000。二维码会公开显示给访客，保存后请用手机实际扫描核对收款账户。

**正式站后台填写的具体值和图片保存在服务器当前的 SQLite 数据库中，随数据库备份。** 邮箱、社媒账号和链接可以直接在后台设置，推送 GitHub 时只提交程序代码。本机测试数据库和服务器数据库各自保存配置。访客可以看到你发布的联系方式和链接，SMTP 等密钥继续放在服务器 `.env` 中。

### 首页热销、新品和产品列表

首页按三张轮播图、**Hot Sale**、**New Arrival**、订阅与分栏页脚排列。产品菜单打开 `/products.html`，可按分类、关键词和集合筛选。当前继续采用产品展示和询盘方式，右上角提供搜索和联系入口。

在 **Product catalog** 新增或编辑商品时，勾选 **Show in Hot Sale**、**Show in New Arrival**，保存后对应商品会进入首页集合并显示标签。每个首页集合显示最多三件，其余可点 View all 查看。尚未标记商品时，热销区展示当前商品，新品区按最新添加顺序展示。下架商品继续从前台隐藏。

### 邮件订阅名单

访客在页脚填写邮箱，主动勾选接收产品消息后提交。邮箱和同意时间保存在当前数据库中，重复提交同一邮箱会合并。管理员在 **Subscribers** 查看名单，点 **Export CSV** 导出，或点 Remove 移除订阅。

当前订阅功能用于收集和管理名单。后续发送营销邮件时，在发信平台导入已同意订阅的名单，并在该平台管理群发和退订。网站现有的询盘邮件通知仍按下方 Resend 指南配置。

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

## 询盘邮件，使用 Resend 从注册到测试

适用于当前已经上线的 `freeflyice.com`。客户提交留言后，网站先保存询盘，再通过 Resend 发一封通知到你们现有的邮箱。按下表和第 1–7 步依次完成。

| 用途 | 本指南使用的值 | 你需要准备什么 |
| --- | --- | --- |
| 发信域名 | `notify.freeflyice.com` | 在 Resend 添加，在 Cloudflare 验证 |
| 发件地址 | `inquiries@notify.freeflyice.com` | 域名验证通过后，填入服务器配置 |
| 收件地址 | 你现有的真实邮箱 | 可以是现有 QQ、Gmail 或公司邮箱，先确认能够收信 |
| SMTP 密码 | Resend API Key，通常以 `re_` 开头 | 在 Resend 创建后，保存在服务器 `.env` |

`notify` 是本指南选用的专用发信子域名。验证完成后，可以直接使用该域名下的发件地址。业务收件地址填写你们正在使用的邮箱。 [Resend 发信域名说明](https://resend.com/docs/dashboard/domains/introduction) · [发件地址说明](https://resend.com/docs/knowledge-base/how-do-I-create-an-email-address-or-sender-in-resend)

### 1. 在 Windows 浏览器注册 Resend

1. 打开 Resend 注册页面，选择页面提供的注册方式，按提示完成账号注册。若提示验证邮箱，先到注册邮箱完成验证。 [Resend 注册](https://resend.com/signup)
2. 登录后进入控制台，先使用 **Free** 套餐即可。目前免费额度为每天 100 封、每月 3,000 封，测试通知也计入额度。 [Resend 额度说明](https://resend.com/docs/knowledge-base/account-quotas-and-limits)
3. 准备两个浏览器标签页，分别打开 Resend 控制台和 Cloudflare 控制台，接下来需要在两个页面之间复制 DNS 记录。

### 2. 在 Resend 添加发信域名

1. 进入 **Domains → Add domain**，域名填 `notify.freeflyice.com`。这里填写域名本身，Region 可以保持默认，保存域名。
2. 打开这个域名的详情。如果页面提供 **Sign in to Cloudflare** 和 **Manual setup**，本指南使用 **Manual setup**，方便逐条核对记录。
3. 使用 **Sending / Enable Sending** 对应的验证记录，Receiving 保持关闭。记录页面保持开着，下一步会用到每一条记录的 **Type、Name、Content / Value** 和 MX 的 **Priority**。 [Resend Cloudflare 接入指南](https://resend.com/docs/guides/dns/cloudflare)

### 3. 在 Cloudflare 添加验证记录，再回 Resend 验证

在 Cloudflare 打开 **freeflyice.com → DNS → Records → Add record**。每填完一条点 **Save**，直到 Resend 要求的发信记录都添加完成。Type 选择 Resend 显示的类型，TTL 选 **Auto**。 [Cloudflare 添加 DNS 记录](https://developers.cloudflare.com/dns/manage-dns-records/how-to/create-dns-records/)

下面是 TXT/MX 方式的常见字段对应关系。**实际记录的类型、名称、内容和优先级，以你的 Resend 域名详情页为准。** 尤其 DKIM 的长字符串和 MX 的服务器地址，要完整复制你页面里的值。

| Resend 记录用途 | Cloudflare Type | Cloudflare Name 示例 | Content / Mail server | Priority |
| --- | --- | --- | --- | --- |
| DKIM 验证 | TXT | `resend._domainkey.notify` | 复制 Resend 的 DKIM 内容，通常是 `p=...` | 留空 |
| Sending 中的 SPF 授权 | TXT | `send.notify` | 复制 Resend 的完整 SPF 内容 | 留空 |
| Sending 中的退信反馈 | MX | `send.notify` | 复制 Resend 的 MX 服务器地址 | 按页面给定值，常见为 `10` |

Resend 如果显示完整名称 `resend._domainkey.notify.freeflyice.com`，Cloudflare 的 Name 填 `resend._domainkey.notify`。同理，`send.notify.freeflyice.com` 对应 `send.notify`。若 Resend 已给出这种相对名称，直接复制即可。 [Resend 的字段映射](https://resend.com/docs/guides/dns/cloudflare#manual-setup)

TXT 和 MX 记录本身没有橙云开关。如果你的 Resend 页面给的是 CNAME 验证记录，就逐条复制其 Type、Name 和 Target，并选择 **DNS only（灰云）**。网站原来的 `@`、`www` 记录和根域名的现有邮箱记录继续按原配置使用，这次新增的记录属于发信子域名。

回到 Resend 的 `notify.freeflyice.com` 详情，点击 **Verify DNS Records**，等发信验证状态显示 **Verified**。若刚保存仍是 Pending，等几分钟后刷新，核对记录的名称和内容。完成标志是所需发信记录验证通过。 [Resend 域名状态说明](https://resend.com/docs/dashboard/domains/manage-domains)

### 4. 在 Resend 创建网站专用 API Key

1. 在 Resend 进入 **API Keys → Create API Key**。
2. Name 填 `Freeflyice website`，Permission 选择 **Sending access**。如果有 Domain 选项，限定为刚验证的 `notify.freeflyice.com`。 [API Key 权限说明](https://resend.com/docs/api-reference/api-keys/create-api-key)
3. 创建后立即复制完整密钥，暂存到你自己的密码管理器。密钥值创建后无法再次查看，下一步会填到服务器的 `SMTP_PASS`。 [Resend 密钥管理](https://resend.com/docs/dashboard/api-keys/introduction)

### 5. 在 Ubuntu 修改现有的 .env

SSH 登录 Ubuntu 后，进入当前项目并打开现有配置。按你现在的服务器目录执行下面两条。若服务在其他目录，使用 `systemctl show apex-goods -p WorkingDirectory --value` 显示的目录。

```bash
cd ~/ecommerce_site
nano .env
```

在文件中找到或添加下面 **7 项邮件设置**，每一项保留一个有效值，行首的 `#` 表示注释，需要去掉。原来的 `DB_PATH`、`APP_ORIGIN`、管理员和其他设置继续使用现有值。

```dotenv
INQUIRY_TO=replace-with-your-real-inbox@example.com
INQUIRY_FROM=inquiries@notify.freeflyice.com
SMTP_HOST=smtp.resend.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=resend
SMTP_PASS="re_替换成第4步创建的完整APIKey"
```

- `INQUIRY_TO` 必须改成你自己的真实收件邮箱，当前程序填写**一个邮箱地址**。
- `INQUIRY_FROM` 使用上面的发件地址。如果你在第 2 步选择了其他子域名，这里同步使用那个已验证域名下的地址。当前程序接收纯邮箱地址，例如 `inquiries@notify.freeflyice.com`。
- `SMTP_PASS` 填第 4 步保存的完整 API Key，保留双引号。其余 SMTP 项按上面填写。465 使用 TLS 加密连接。 [Resend SMTP 参数](https://resend.com/docs/send-with-smtp)

按 **Ctrl+O → Enter → Ctrl+X** 保存退出。真实密钥只填在服务器的 `.env` 中，项目已忽略该文件。GitHub 中的 README 和 `.env.example` 只保留示例值。

### 6. 重启网站，让邮件配置生效

在 Ubuntu 执行。

```bash
sudo systemctl restart apex-goods &&
  systemctl is-active apex-goods &&
  curl -fsS http://127.0.0.1:3000/api/health
```

应看到 `active` 和 `"status":"healthy"`，端口按实际的 `PORT` 调整。随后在 Windows 浏览器登录 `https://www.freeflyice.com/admin.html`，进入 **Inquiries**。如果看到 **Email notifications are unconfigured** 或单条留言的 **Email unconfigured**，回第 5 步检查收发件邮箱、7 项设置是否生效，以及是否编辑了服务实际使用的 `.env`。后台识别到配置后，继续下一步测试实际发信。

### 7. 通过真实网站提交一条测试询盘

1. 在 Windows 浏览器打开 `https://www.freeflyice.com/contact.html`。如果你的主站使用根域名，就使用根域名下的同一路径。
2. Name 填 `Resend test`，Email 填你能查看的测试客户邮箱，Message 填一段容易识别的文字，例如 `Freeflyice 首次 Resend 发信测试`，提交一次。
3. 到后台 **Inquiries**，点 **Refresh**，展开新留言。看到 **Accepted by mail server**，表示 SMTP 服务已接受通知。程序先保存询盘，所以可以在这里检查是否成功记录客户留言。
4. 打开 Resend 控制台的 **Emails**，找到对应收件地址和主题 `Freeflyice inquiry #编号`，检查投递状态。SMTP 发出的邮件同样会出现在这里。 [Resend SMTP 邮件记录](https://resend.com/docs/send-with-smtp#faq)
5. 打开 `INQUIRY_TO` 对应的真实邮箱，同时检查收件箱和垃圾邮件。确认通知中包含客户姓名、邮箱和留言，再点邮件客户端的 **回复**，确认收件人是测试客户的 Email。网站设置了客户邮箱为 Reply-To。

**完成标志**是后台有询盘记录、Resend 有对应发信记录、真实收件邮箱收到了通知。后台的邮件接受状态表示服务已接收发送请求，最终还要以收件邮箱实际收到为准。

### 发信失败时，按现象排查

先在 Ubuntu 查看网站日志。

```bash
sudo journalctl -u apex-goods -n 100 --no-pager
```

| 现象 | 检查和处理 |
| --- | --- |
| Resend 的域名仍是 Pending | 核对 Cloudflare 中验证记录的 Type、Name、Content，尤其 `notify` 是否保留，以及 CNAME 是否为 DNS only |
| 后台提示 Email unconfigured | 核对第 5 步的 7 项，`INQUIRY_TO` 和 `INQUIRY_FROM` 各填一个纯邮箱地址，保存后重启 |
| 日志有 EAUTH | 核对 `SMTP_USER=resend`、完整 API Key，以及 Key 的发信权限和允许的域名 |
| 连接超时或 ECONNECTION、ESOCKET | 核对主机名和 TLS 配置，检查服务器的 DNS 与到 SMTP 端口的出站访问。465 无法连通时，可改为 `SMTP_PORT=587` 和 `SMTP_SECURE=false`，保存并重启，程序会使用 STARTTLS |
| Resend 提示发件域名或地址有问题 | 确认 `INQUIRY_FROM` 使用第 2 步实际验证的域名，且 API Key 允许该域名 |
| 后台显示 Accepted by mail server，但邮箱没收到 | 在 Resend 的 Emails 中检查是否退信或被拒收，核对真实收件地址，并检查垃圾邮件 |
| 免费额度耗尽 | 在 Resend 查看额度，等额度恢复或升级后重试。每日额度按 UTC 零点恢复。 [额度及重试说明](https://resend.com/docs/knowledge-base/account-quotas-and-limits) |

修复配置并重启后，在后台 **Inquiries** 展开之前发送失败或未配置邮件的留言，点 **Retry notification** 补发。当前程序通过这个按钮手动重试。测试成功后，后续新询盘会自动发出通知。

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
