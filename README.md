# Freeflyice

A product catalog and inquiry site with a Node.js server, SQLite, and a private admin inbox. Visitors can browse product details and send general or product-specific inquiries. The frontend uses plain HTML, CSS, and JavaScript.

已经装好 Caddy、准备从临时站接正式域名时，直接从下方的第 1 步开始。[正式上线操作顺序](#production-deploy)

服务器已经在运行网站，只想升级代码时，直接看 [更新已运行的网站（保留现有数据）](#update-existing-site)。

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

## 正式上线，按顺序操作（Caddy + Cloudflare）

适用于你现在的情况——Windows 11 电脑、Ubuntu 20.04 服务器、Caddy 已安装、域名在其他注册商购买、Cloudflare 账号刚注册好。按下面的第 1–8 步顺序完成。

**先在 Cloudflare 添加域名和 DNS，再到原注册商更换 Nameserver，等域名激活后，在 Ubuntu 填写 `.env` 并部署。最后验证 HTTPS，开启橙云。**

| 步骤 | 在哪里操作 | 完成后应该看到什么 |
| --- | --- | --- |
| 1. 添加域名 | Cloudflare | 账号里出现你的域名 |
| 2. 填 DNS 记录 | Cloudflare | `@` 和 `www` 两条记录都是灰云 |
| 3. 更换 Nameserver | 原注册商，随后回 Cloudflare | 域名状态变为 Active |
| 4. 填网站配置 | Ubuntu SSH 终端 | 正式网址和现有数据库路径已写入 `.env` |
| 5. 开放端口并部署 | 云服务器控制台、Ubuntu SSH 终端 | 正式域名的 HTTPS 页面可以打开 |
| 6. 配置访客 IP | Ubuntu SSH 终端 | Caddy 配置检查通过 |
| 7. 开启 Cloudflare 代理 | Cloudflare | Full (strict)、边缘证书 Active、网站记录橙云 |
| 8. 检查网站 | Windows 浏览器 | 原商品、图片、后台和询盘可用 |

下面以 `example.com`、`www.example.com` 和 `203.0.113.10` 为例。每次遇到它们，都换成你自己的域名和服务器公网 IPv4。原数据库继续用项目里的 `data/cloudflare-preview.db`。

### 1. 在 Cloudflare 添加已买好的域名

在 Windows 浏览器登录 Cloudflare，按下面的顺序点击。[打开 Cloudflare 控制台](https://dash.cloudflare.com/)

1. 进入 **Domains（域名）**，点击 **Onboard a domain（添加域名）**。
2. 输入 `example.com` 这样的根域名。输入框里只写域名本身。
3. 选择 **Quick scan for DNS records**，点击 **Continue**。
4. 选择 **Free** 套餐，继续到查看 DNS 记录的页面。[Cloudflare 域名接入说明](https://developers.cloudflare.com/fundamentals/manage-domains/add-site/)

**完成标志**是 Cloudflare 账号里出现这个域名，并能打开它的 DNS 记录页面。

### 2. 在 Cloudflare 填好网站的 DNS 记录

在接入向导的 DNS 页面，或进入该域名的 **DNS → Records**。点击 **Add record**，填写并保存以下两条记录。

| Type | Name | IPv4 address / Target | Proxy status | TTL |
| --- | --- | --- | --- | --- |
| A | `@` | 服务器公网 IPv4，例如 `203.0.113.10` | DNS only（灰云） | Auto |
| CNAME | `www` | 你的根域名，例如 `example.com` | DNS only（灰云） | Auto |

`@` 表示根域名。先保持灰云，让 Caddy 稍后可以申请证书。已有旧的网站记录时，将目标改成自己的服务器。添加 `www` 的 CNAME 前，清掉同名的旧网站记录。只有服务器已配置公网 IPv6 时才保留网站的 AAAA 记录。[添加和修改 DNS 记录](https://developers.cloudflare.com/dns/manage-dns-records/how-to/create-dns-records/)

如果这个域名已经在收发邮件，对照原 DNS 页面保留 MX、SPF、DKIM、DMARC 和邮箱验证记录。邮件主机记录保持 DNS only。

**完成标志**是 `@` 和 `www` 目标正确，两条记录都显示灰云。

### 3. 到原注册商更换 Nameserver，再等 Cloudflare 激活

1. 在 Cloudflare 接入向导中复制分配给你的两条 **Nameserver**，一般长得像 `某个名字.ns.cloudflare.com`。页面显示的两条地址就是你要填的值。
2. 打开**购买域名的网站**，进入该域名的管理页面，找到 **Nameservers / 域名服务器 / DNS 服务器** 设置。
3. 如果原来开启了 DNSSEC，先在注册商停用。选择自定义域名服务器，将原有 Nameserver 替换成 Cloudflare 的两条地址并保存。这里填写的是前一步复制的两个主机名。[更换域名服务器](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/)
4. 回到 Cloudflare 的 **Domains** 页面，等该域名状态从 **Pending Nameserver Update** 变成 **Active**。域名服务器变更需要时间，Cloudflare 文档提示可等待最多约 24 小时。[Cloudflare 激活状态](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/#35-verify-changes)

域名以后继续在原注册商续费。新的 DNS 记录在 Cloudflare 添加和修改。

**看到 Active 后再做第 4 步。**

### 4. 在 Ubuntu 填写正式网站的 `.env`

在 Ubuntu 的 SSH 终端进入**原来运行临时站的项目目录**。按你之前的终端记录，下面使用 `/opt/ecommerce_site`。先确认现在的数据库文件在这里。

```bash
cd /opt/ecommerce_site
ls -lh data/cloudflare-preview.db
```

应显示这个文件及其大小。如果找不到文件，先确认进入的是原项目目录。接着创建或打开 `.env`。

```bash
(test -e .env || install -m 600 .env.example .env) && nano .env
```

将下面这些设置改为示例格式。把 `APP_ORIGIN` 换成你的正式 HTTPS 网址。`DB_PATH` 沿用现在的临时站数据库。已有 SMTP 配置时继续保存在同一文件中。

```dotenv
NODE_ENV=production
HOST=127.0.0.1
PORT=3000
APP_ORIGIN=https://www.example.com
TRUST_PROXY=true
DB_PATH=data/cloudflare-preview.db
SEED_DEMO_DATA=false
ENABLE_DEMO_CHECKOUT=false
```

按 **Ctrl+O**，按 **Enter** 保存，再按 **Ctrl+X** 退出。已有数据库中的管理员密码会继续生效。

**完成标志**是 `APP_ORIGIN` 填了正式网址、`DB_PATH=data/cloudflare-preview.db`。

### 5. 开放网站端口，在 Ubuntu 启动正式服务

先打开**云服务器控制台**，找到这台服务器的 **安全组 / 防火墙 / 入站规则**，允许公网访问 **TCP 80** 和 **TCP 443**。现有 SSH 规则也要保留。

然后在 **Ubuntu SSH 终端**执行 `sudo ufw status`。如果显示 `Status: active`，执行下面两条命令放行网站端口。[Ubuntu 防火墙](https://ubuntu.com/server/docs/how-to/security/firewalls/)

```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

在运行临时站的窗口按 **Ctrl+C** 停止网站，也停止 Quick Tunnel。回到原项目目录，确认已经同步到包含现有数据库支持的新版代码，然后运行部署脚本。把参数换成你的根域名。

```bash
bash deploy/deploy-linux.sh example.com
```

脚本会启动正式网站并配置 Caddy。接着在 **Windows 浏览器**打开 `https://www.example.com/api/health`，应看到 `"status":"healthy"`。打开 `https://example.com/`，应跳转到 `https://www.example.com/`。Caddy 会自动申请和续期 HTTPS 证书。[Caddy 自动 HTTPS](https://caddyserver.com/docs/automatic-https)

**两个 HTTPS 地址正常后再做第 6 步。** 若证书申请或网站启动失败，在 Ubuntu 查看日志。

```bash
sudo journalctl -u apex-goods -u caddy -n 100 --no-pager
```

### 6. 在 Ubuntu 配置 Caddy 识别真实访客 IP

网站会按访客 IP 对登录和询盘限流。先在 Ubuntu 执行下面的命令，获取 Cloudflare 当前使用的 IPv4 和 IPv6 网段。复制输出的整行内容。[Cloudflare 官方网段](https://www.cloudflare.com/ips/)

```bash
cf_ipv4=$(curl -fsS https://www.cloudflare.com/ips-v4) &&
  cf_ipv6=$(curl -fsS https://www.cloudflare.com/ips-v6) &&
  printf '%s\n%s\n' "$cf_ipv4" "$cf_ipv6" | paste -sd ' ' -
```

执行 `sudo nano /etc/caddy/Caddyfile`，在文件开头加入以下内容。把 `<CLOUDFLARE_CIDRS>` 换成刚才复制的整行网段。如果开头已有全局 `{ ... }`，将 `servers` 合入原来的全局块。[Caddy 可信代理](https://caddyserver.com/docs/caddyfile/options#trusted-proxies)

```caddyfile
{
    servers {
        trusted_proxies static <CLOUDFLARE_CIDRS>
        client_ip_headers CF-Connecting-IP
    }
}
```

按 **Ctrl+O**、**Enter** 保存，**Ctrl+X** 退出，再验证并加载配置。

```bash
sudo -u caddy caddy validate --config /etc/caddy/Caddyfile &&
  sudo systemctl reload caddy
```

**配置检查成功后再做第 7 步。**

### 7. 回 Cloudflare 设置 HTTPS，再开启橙云

这一步全部在 **Cloudflare 控制台**完成。

1. 打开该域名的 **SSL/TLS → Overview**，将加密模式设为 **Full (strict)** 并保存。页面显示 **Automatic SSL/TLS** 与 **Custom SSL/TLS** 时，先选 **Custom SSL/TLS**，再选择 **Full (strict)**。[加密模式设置](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/)
2. 打开 **SSL/TLS → Edge Certificates**，等 **Universal SSL** 证书状态显示 **Active**。[边缘证书状态](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/enable-universal-ssl/)
3. 打开 **DNS → Records**，分别编辑 `@` 和 `www` 的网站记录，将 **Proxy status** 切成 **Proxied（橙云）** 并保存。若有网站 AAAA 记录也一起切换。[灰云和橙云](https://developers.cloudflare.com/dns/proxy-status/)

**完成标志**是 Full (strict)、边缘证书 Active、两条网站记录橙云。

### 8. 在 Windows 浏览器检查正式网站

打开 `https://www.example.com`，检查商品和图片。再进入 `/admin.html`，用原来的管理员密码登录。到 `/contact.html` 提交一条询盘，确认后台 **Inquiries** 能查到。已配置 SMTP 时，再确认业务邮箱收到邮件。

还可以在 **Windows PowerShell** 检查是否经过 Cloudflare，下面命令的响应头中应包含 `cf-ray`。

```powershell
curl.exe -I https://www.example.com/
```

自定义 Cloudflare 规则时，让 `/.well-known/acme-challenge/*` 正常到达 Caddy，以便续期证书。网站后台 `/admin.html` 和 `/api/*` 应避开自定义缓存规则。

### 日后改配置、更新代码和排查

只更新网站代码，按 [更新已运行的网站（保留现有数据）](#update-existing-site) 操作。域名、DNS 和 Cloudflare 设置可以继续沿用。

如果修改了域名、端口等部署配置，在原项目目录编辑 `.env` 后，重新运行最初使用的部署命令。下例中的参数仍是跳转到主站的根域名。

```bash
bash deploy/deploy-linux.sh example.com
```

**Pending Nameserver Update** 时核对第 3 步保存的两个域名服务器。**522** 时核对第 2 步的 IP、第 5 步的防火墙和 Caddy 是否运行。**526** 时检查第 5 步的源站 HTTPS 证书。[Cloudflare 522 排查](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-522/) · [Cloudflare 526 排查](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-526/)

### 补充安装和部署方式

<details>
<summary>展开查看 Ubuntu 20.04 的 Caddy 安装命令</summary>

在服务器上执行。最后一条应显示 `active`。安装失败时用 `sudo journalctl -u caddy -n 50 --no-pager` 查看日志。[Caddy 官方安装说明](https://caddyserver.com/docs/install#debian-ubuntu-raspbian)

```bash
sudo apt update
sudo apt install -y ca-certificates curl gnupg nano debian-keyring debian-archive-keyring \
  apt-transport-https iproute2 util-linux dnsutils ufw
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key \
  | sudo gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt \
  | sudo tee /etc/apt/sources.list.d/caddy-stable.list > /dev/null
sudo chmod 644 /usr/share/keyrings/caddy-stable-archive-keyring.gpg \
  /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install -y caddy
caddy version
systemctl is-active caddy
```

</details>

<a id="manual-linux-deploy"></a>

<details>
<summary>手动部署（需要自己维护服务配置时）</summary>

安装 Caddy、配置域名和 `.env` 后，可用下面的步骤手动配置服务。示例用 `/var/lib/apex-goods` 保存数据库。若从临时站沿用项目目录下的数据库，部署脚本会自动配置原文件的权限。

1. 创建让 systemd 运行网站的专用账号 `apex-goods`、给它数据库目录和 `.env` 的读取权限，再用当前登录账号安装项目依赖。日常登录服务器仍使用原来的 SSH 账号。

   ```sh
   id -u apex-goods >/dev/null 2>&1 || \
     sudo useradd --system --user-group --home-dir /var/lib/apex-goods --shell /usr/sbin/nologin apex-goods
   sudo install -d -o apex-goods -g apex-goods -m 0700 /var/lib/apex-goods
   sudo chgrp apex-goods .env
   chmod 640 .env
   npm ci --omit=dev --ignore-scripts
   ```

2. 运行 `sudo nano /etc/systemd/system/apex-goods.service`，粘贴下面的内容并保存。把 `WorkingDirectory` 和 `ExecStart` 中的 `/opt/ecommerce_site` 换成你的实际项目路径。用 `command -v node` 确认 `/usr/bin/node` 是否与你的 Node 路径一致。

   ```ini
   [Unit]
   Description=Freeflyice product catalog
   After=network.target

   [Service]
   User=apex-goods
   Group=apex-goods
   WorkingDirectory=/opt/ecommerce_site
   ExecStart=/usr/bin/node /opt/ecommerce_site/src/server.js
   Restart=on-failure
   UMask=0077
   NoNewPrivileges=true

   [Install]
   WantedBy=multi-user.target
   ```

   ```sh
   sudo systemctl daemon-reload
   sudo systemctl enable --now apex-goods
   curl -fsS http://127.0.0.1:3000/api/health
   ```

3. 运行 `sudo nano /etc/caddy/Caddyfile`，将下面的站点块加到文件末尾，替换站点和跳转中的示例域名。网站主地址要与 `.env` 中的 `APP_ORIGIN` 一致。如果只配置了一个域名，保留主站的 `reverse_proxy` 块即可。如果文件里已经有同名站点，编辑已有的那一块。

   ```caddyfile
   example.com {
       redir https://www.example.com{uri} permanent
   }

   www.example.com {
       reverse_proxy 127.0.0.1:3000 {
           header_up X-Real-IP {client_ip}
       }
   }
   ```

   保存后检查配置。`caddy validate` 成功后再重新加载 Caddy，检查公开的 HTTPS 地址。

   ```sh
   sudo -u caddy caddy validate --config /etc/caddy/Caddyfile
   sudo systemctl reload caddy
   curl -fsS https://www.example.com/api/health
   ```

   `TRUST_PROXY=true` 只用于应用端口不公开、且反向代理会覆盖 `X-Real-IP` 的部署。否则设为 `false`，应用按实际连接地址限流。现有 Nginx 可以用 `proxy_set_header X-Real-IP $remote_addr;`，并保留原始 Host。

手动部署完成后，继续上面第 6–8 步配置访客 IP 和 Cloudflare。日后更新代码，按 [更新已运行的网站（保留现有数据）](#update-existing-site) 操作。

</details>

<details>
<summary>Docker Compose 部署（可选）</summary>

服务器已经装有 Docker 时，可以让 Compose 安装 Node 依赖并管理应用进程。使用同一份 `.env`，至少填写 `APP_ORIGIN` 和 `ADMIN_PASSWORD`，然后执行：

```sh
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 web
curl -fsS http://127.0.0.1:3000/api/health
```

默认 `docker-compose.yml` 将 Web 端口绑定在主机的 `127.0.0.1:3000`，可展开 [手动部署](#manual-linux-deploy)，按第 3 步配置主机上的 Caddy。容器将数据库保存在 `ecommerce_data` 卷内。修改 `.env` 后执行 `docker compose up -d --force-recreate web`，让容器读取新配置。更新代码用 `docker compose up -d --build`。

如果已经使用 `docker-compose.prod.yml`，继续在命令中加 `-f docker-compose.prod.yml`，沿用原来的数据库卷和 Nginx。该文件里的 Nginx HTTPS 示例需要填入正式域名和证书路径。切换 Compose 文件会切换数据库卷，迁移前先备份。重启或更新时请保留数据库卷。

</details>

<a id="update-existing-site"></a>

## 更新已运行的网站（保留现有数据）

更新就在服务器的**原项目目录**进行。当前商品、上传的图片、询盘、管理员密码，以及新版的 Logo 和 Banner，都保存在 SQLite 数据库中。商品使用外部图片网址时，数据库保存的是图片网址，图片仍由原网站提供。只要继续使用同一份数据库，更新代码就会保留这些内容；新版启动时会自动补充所需的数据表。

保留服务器的 `.env` 和 `data/`。你之前临时站使用的是 `data/cloudflare-preview.db`，以后接正式域名也可以一直用它；如果服务器实际使用其他数据库路径，就沿用实际路径。`.env` 中的 `ADMIN_PASSWORD` 只用于首次创建管理员，更新已有数据库不会用它覆盖现有密码。

### 1. 先在 Windows 把这一版代码推送到 GitHub

在 GitHub Desktop 打开 `ecommerce_website` 仓库，确认本次修改已经 **Commit**，再点 **Push origin**。记下当前分支名称。服务器只能拉取已经推送到 GitHub 的提交。

### 2. 在 Ubuntu 进入原项目，确认运行方式

以下命令都在 **Ubuntu 的 SSH 终端**运行。示例使用你之前的 `/opt/ecommerce_site`，如果实际目录不同，只改 `cd` 后面的路径。

```bash
cd /opt/ecommerce_site
git branch --show-current
git status --short
systemctl is-active apex-goods
```

分支应与刚才推送的分支一致；`git status --short` 应没有输出。如果有服务器上的代码修改，先保留并处理这些修改，暂时不要继续拉取。如果服务显示 `active`，按下面第 3–5 步操作。品牌改为 Freeflyice 后，服务名称仍沿用 `apex-goods`。

如果你仍通过 `sh ./run.sh` 在终端启动网站，或仍使用 Cloudflare 临时网址，直接看本节末尾的“临时测试站更新”。Docker 部署继续使用上面的 Docker 更新方式和原数据库卷。

### 3. 先备份现有数据库和配置

确认 `.env` 的 `DB_PATH` 指向当前在用的数据库。**不需要重新复制 `.env.example`，也不需要重新设置管理员密码。** 然后执行：

```bash
backup_dir="/var/lib/apex-goods/backups/before-update-$(date +%Y%m%d-%H%M%S)"
sudo install -d -o apex-goods -g apex-goods -m 700 "$backup_dir" &&
  sudo install -m 600 .env "$backup_dir/.env" &&
  sudo -u apex-goods node src/backup-db.js "$backup_dir/site.db" &&
  git rev-parse HEAD | sudo tee "$backup_dir/code-version.txt" > /dev/null
```

必须看到 `Created SQLite snapshot at .../site.db`，并且命令没有报错，才继续下一步。备份包含数据库中上传的图片、商品和管理员密码；备份程序会一并包含 SQLite WAL 中已经提交的数据，可以在网站运行时执行。

执行 `printf '%s\n' "$backup_dir"` 可以查看本次备份目录。`.env` 中含有邮件密钥，备份应保持私有，并另外保存到你自己的安全存储中。

### 4. 拉取代码，安装依赖并重启

先拉取代码。这一步不会覆盖被 Git 忽略的 `.env` 和 `data/`：

```bash
git pull --ff-only
```

**拉取成功后**，执行下面的命令。安装依赖时会短暂停机，完成后重新启动网站；Caddy 和 Cloudflare 配置继续沿用。

```bash
sudo systemctl stop apex-goods &&
  npm ci --omit=dev --ignore-scripts &&
  sudo systemctl start apex-goods
```

如果拉取提示冲突、分支不一致或认证错误，先处理错误，不要继续下一条命令。若安装依赖失败，网站会保持停止；修复报错后重新执行 `npm ci --omit=dev --ignore-scripts && sudo systemctl start apex-goods`。

### 5. 确认更新成功

```bash
systemctl is-active apex-goods
curl -fsS http://127.0.0.1:3000/api/health
```

应看到 `active` 和 `"status":"healthy"`。如果 `.env` 的 `PORT` 不是 `3000`，将上面的端口换成原来的值。在 Windows 浏览器打开原网站，按 **Ctrl+F5** 刷新，确认商品、图片和原管理员密码都正常；进入后台的 **Appearance** 页面，可以设置 Logo 和首页 Banner，再提交一条测试询盘。

启动失败时查看 `sudo journalctl -u apex-goods -n 100 --no-pager`。如果商品突然变空或原密码不对，先核对项目目录和 `DB_PATH`，确认服务读的是原数据库。保留当前文件与备份，先排查原因。

<details>
<summary>临时测试站更新：仍在终端启动，或仍用 Cloudflare 临时网址</summary>

先完成上面的第 1 步。在运行网站的 SSH 窗口按 **Ctrl+C** 停止网站。若 `cloudflared` 仍在另一个窗口运行，可以让它继续开着，临时网址也继续使用。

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

同样将 `DB_PATH` 换成你实际在用的路径。若隧道也重启过，就输入隧道给出的新网址。网站启动后，按上面第 5 步检查网页、商品图片和原管理员密码；此方式没有 systemd 服务，跳过 `systemctl` 检查。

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
