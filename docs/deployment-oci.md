<a id="production-deploy"></a>
<a id="cloudflare-domain"></a>

# OCI 首次上线（Ubuntu + Caddy + Cloudflare）

这份指南适用于在 OCI Ubuntu 实例上首次部署或迁移 Freeflyice。站点已经上线、只想更新代码时，直接按 README 操作。 [日常更新步骤](../README.md#update-existing-site)

### 0. 登录 OCI 实例并确认环境

在 **OCI 控制台 → Compute → Instances** 找到实例的公网 IP。官方 Ubuntu 镜像的默认用户名是 `ubuntu`，私钥要对应创建实例时添加的公钥。在 Windows PowerShell 执行以下命令，替换私钥路径和 IP。看到 `Permission denied (publickey)` 时，先核对用户名和私钥。如果连接超时，检查实例公网 IP、子网的互联网路由及允许你当前 IP 访问 TCP 22 的规则。 [OCI SSH 登录说明](https://docs.oracle.com/en-us/iaas/Content/Compute/Tasks/connect-to-linux-instance.htm)

```powershell
ssh -i "C:\Users\你的用户名\Downloads\server-key.pem" ubuntu@203.0.113.10
```

在 Ubuntu 终端检查软件和服务配置。部署时以平时的 SSH 账号运行，创建服务账号、修改系统文件和管理服务时，脚本会直接执行相应的 `sudo` 命令。你这台 OCI 实例使用命令免密码授权，沿用现有权限即可。`sudo -v` 的身份验证策略可以与具体命令的免密码授权不同，因此部署流程直接使用所需命令。若某条实际命令权限不足，按该条命令的错误排查。 [Ubuntu sudoers 说明](https://manpages.ubuntu.com/manpages/focal/man5/sudoers.5.html)

```bash
node --version
npm --version
git --version
command -v curl flock ss
command -v caddy
systemctl show caddy -p User -p Group -p ExecStart -p ExecReload
```

Node.js 需要 22.13 或以上，`command -v` 应为每个所列程序显示路径。如果软件或项目代码还没准备好，先按 README 中 Ubuntu 测试的第 2–3 步安装和下载。Caddy 可以使用 APT 软件包，也可以使用 `/usr/local/bin/caddy` 静态二进制。已有服务时确认它以专用非 root 账号运行，并从 `/etc/caddy/Caddyfile` 读取配置。 [准备 Node.js 和项目](../README.md#先在-ubuntu-服务器上测试) · [安装 Caddy](#install-caddy)

接下来按第 1–8 步完成 DNS、服务器配置和公网验证。新域名先用灰云连接源站，确认 Caddy 的 HTTPS 正常后再开启橙云。

| 步骤 | 在哪里操作 | 完成后应该看到什么 |
| --- | --- | --- |
| 1. 添加域名 | Cloudflare | 账号里出现你的域名 |
| 2. 填 DNS 记录 | Cloudflare | `@` 和 `www` 两条记录都是灰云 |
| 3. 更换 Nameserver | 原注册商，随后回 Cloudflare | 域名状态变为 Active |
| 4. 填网站配置 | Ubuntu SSH 终端 | 正式网址和选定的数据库路径已写入 `.env` |
| 5. 开放端口并部署 | 云服务器控制台、Ubuntu SSH 终端 | 正式域名的 HTTPS 页面可以打开 |
| 6. 配置访客 IP | Ubuntu SSH 终端 | Caddy 配置检查通过 |
| 7. 开启 Cloudflare 代理 | Cloudflare | Full (strict)、边缘证书 Active、网站记录橙云 |
| 8. 检查网站 | Windows 浏览器 | 原商品、图片、后台和询盘可用 |

下面以 `example.com`、`www.example.com` 和 `203.0.113.10` 为例。把它们换成你的域名和服务器公网 IPv4。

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

在 Ubuntu 的 SSH 终端进入部署代码所在的目录。沿用临时站时，进入原来的项目目录。创建或打开 `.env`。

```bash
(test -e .env || install -m 600 .env.example .env) && nano .env
```

在 `.env` 中找到并修改这些设置。把 `APP_ORIGIN` 填成后台和访客实际使用的正式 HTTPS 网址，例如 `https://www.example.com`，只填协议和主机名。已有 SMTP 配置时一并保留。

```dotenv
NODE_ENV=production
HOST=127.0.0.1
PORT=3000
APP_ORIGIN=https://www.example.com
TRUST_PROXY=true
DB_PATH=/var/lib/apex-goods/ecommerce.db
SEED_DEMO_DATA=false
ENABLE_DEMO_CHECKOUT=false
```

按实际部署情况选择数据库。

- **全新空站**用上面的 `/var/lib/apex-goods/ecommerce.db`，并在 `.env` 增加 `ADMIN_PASSWORD`，填写你自己的至少 12 字符密码。服务首次启动会创建数据库和管理员。
- **保留原站内容**用原来真实的 `DB_PATH`。例如，在同一台 VM 上把临时站转为正式站，可以设置 `DB_PATH=data/cloudflare-preview.db`。同一目录下先用 `ls -lh data/cloudflare-preview.db` 确认文件存在。相对路径从项目目录解析。若要迁到新 VM，先制作数据库快照，再把快照放到新实例的服务可读写的数据库路径。管理员继续使用原密码。 [数据库备份](../README.md#其他配置与备份)

按 **Ctrl+O**、**Enter** 保存，再按 **Ctrl+X** 退出。

<a id="oci-network"></a>

### 5. 开放 OCI 和 Ubuntu 两层防火墙，再启动正式服务

**OCI 层。** 在实例的主 VNIC 查看关联的 **Network Security Group（NSG）** 和所属子网的 **Security List**。在适用于该 VNIC 的 NSG 或 Security List 里添加有状态的入站规则，协议选 TCP，目标端口分别填 `80` 和 `443`。首次用灰云连接公网 IPv4 源站时，来源填 `0.0.0.0/0`。保留现有 SSH 规则，应用端口 `3000` 继续仅在本机监听。 [OCI 安全列表和网络安全组](https://docs.oracle.com/en-us/iaas/Content/Network/Concepts/securitylists.htm)

**Ubuntu 层。** 在 SSH 终端查看 UFW 和 iptables。当时 OCI 实例的 UFW 显示 `inactive`，但 iptables 的 `INPUT` 链中仍有 `REJECT`，公网请求因此到不了 Caddy。

```bash
sudo ufw status
sudo iptables -L INPUT -n -v --line-numbers
```

如果实例用 UFW 管理防火墙，按 UFW 的方式放行网站端口。 [Ubuntu 防火墙](https://ubuntu.com/server/docs/how-to/security/firewalls/)

```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

如果 UFW 未启用、实例直接使用 iptables，并且已确认 80/443 被后续规则拒绝，可把一条仅放行这两个端口的 IPv4 规则放在拒绝规则之前。下例适用于希望开放这两个端口给公网、且现有规则中没有同等放行规则的实例。

```bash
sudo iptables -I INPUT 1 -p tcp -m multiport --dports 80,443 -j ACCEPT
sudo iptables -L INPUT -n --line-numbers
```

确认规则和网站均正常后，按实例现有方式保存防火墙规则。如果实例使用 `iptables-persistent`，执行 `sudo netfilter-persistent save`，再用 `systemctl is-enabled netfilter-persistent` 确认开机加载。重新启动实例后再次检查 `INPUT` 和公网 HTTPS。 [Ubuntu netfilter-persistent 手册](https://manpages.ubuntu.com/manpages/focal/man8/netfilter-persistent.8.html)

**启动站点。** 如果在同一台机器上从临时站切换，在旧网站的终端按 **Ctrl+C** 停止它，并停止 Quick Tunnel。在项目目录用平时的 SSH 账号运行部署脚本。下例假设 `APP_ORIGIN=https://www.example.com`，参数表示要重定向到主站的根域名。如果根域名本身就是唯一主站，省略该参数。

```bash
bash deploy/deploy-linux.sh example.com
```

脚本会启动 Node.js、配置 Caddy 并检查本机应用。如果终端提示本机健康检查通过，再从 **Windows PowerShell** 验证公网 TCP 端口和 HTTPS。灰云阶段，用实例公网 IP 测端口，用域名测 HTTPS。

```powershell
Test-NetConnection 203.0.113.10 -Port 80
Test-NetConnection 203.0.113.10 -Port 443
curl.exe -fsS https://www.example.com/api/health
```

两个 TCP 检查应为 `True`，公网接口应返回 `"status":"healthy"`。配置了根域名跳转时，在浏览器打开根域名并确认跳转到主站。Caddy 会自动申请和续期 HTTPS 证书。 [Caddy 自动 HTTPS](https://caddyserver.com/docs/automatic-https)

**公网 HTTPS 验证成功后再做第 6 步。** 若访问失败，先在 Ubuntu 分别检查应用、监听端口和日志。应用正常且 Caddy 正在监听时，按上面的 OCI 与 Ubuntu 两层规则排查连接超时。证书失败还要核对 DNS 目标是否正确，有没有指向旧服务器的 A 或 AAAA 记录。

```bash
curl -fsS http://127.0.0.1:3000/api/health
sudo ss -ltnp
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

在 **Caching → Configuration → Browser Cache TTL** 选择 **Respect Existing Headers**，让本站 HTML、CSS、JS 的 `no-cache` 设置生效。如果更新后样式仍旧，按 [README 的缓存排查步骤](../README.md#更新后仍显示旧版或出现-403) 对比文件并清理缓存。[Cloudflare 官方说明](https://developers.cloudflare.com/cache/how-to/edge-browser-cache-ttl/set-browser-ttl/)

### 常见上线问题

- **Pending Nameserver Update** 时，核对第 3 步保存的两个域名服务器。
- **522** 时，核对第 2 步的 IP、第 5 步的两层防火墙和 Caddy 的监听状态。 [Cloudflare 522 排查](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-522/)
- **526** 时，检查第 5 步的源站证书是否有效、是否覆盖正在访问的主机名。 [Cloudflare 526 排查](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-526/)
- **`APP_ORIGIN` 报错或登录后保存失败**时，核对第 4 步配置和实际打开的 HTTPS 主站地址，确认没有填入临时网址或自定义端口。
- **商品为空或原管理员密码无法登录**时，核对第 4 步的原数据库路径和数据库文件权限。原文件在就优先保留并检查其内容。

以后只改 SMTP 等应用设置时，编辑现有的 `.env`，再重启 `apex-goods`。如果改主域名或应用端口，也同步修改 Caddy 的站点和反向代理配置。用脚本管理 Caddy 的站点可以重新执行第 5 步的部署命令，按新的跳转域名调整参数。手动配置的 Caddyfile 可以按下方手动部署的第 3 步验证和重新加载。

<a id="install-caddy"></a>

### 安装 Caddy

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

<details>
<summary>APT 找不到 Caddy 时，用静态二进制和 systemd 安装</summary>

以下适用于首次配置 Caddy 的实例。已有可用的非 root Caddy 服务时，直接在第 0 步核对其配置。

1. 运行 `uname -m`。在 Caddy 官方发布页面下载对应的 Linux 二进制，`x86_64` 对应 AMD64，`aarch64` 对应 ARM64。按官方说明验证下载并解压，在解压目录运行以下命令。二进制已放到该路径时，只需检查版本。 [Caddy 静态二进制安装](https://caddyserver.com/docs/install#static-binaries)

   ```bash
   sudo install -m 0755 ./caddy /usr/local/bin/caddy
   /usr/local/bin/caddy version
   ```

2. 准备服务账号、证书存储目录和配置文件路径。已有 `caddy` 账号时，确认其主目录可写，并继续使用已有证书目录。

   ```bash
   getent group caddy >/dev/null || sudo groupadd --system caddy
   id -u caddy >/dev/null 2>&1 || sudo useradd --system --gid caddy \
     --create-home --home-dir /var/lib/caddy --shell /usr/sbin/nologin caddy
   sudo install -d -m 0755 /etc/caddy
   sudo touch /etc/caddy/Caddyfile
   sudo -u caddy test -r /etc/caddy/Caddyfile
   ```

3. 从官方 systemd 指南获取 `caddy.service`，将 `ExecStart` 和 `ExecReload` 中的二进制路径改为 `/usr/local/bin/caddy`，配置路径使用 `/etc/caddy/Caddyfile`。保留官方服务文件的 `User=caddy`、`Group=caddy` 和绑定 80/443 所需的权限设置。首次安装时在文件所在目录执行下面几条。已有自定义 root 服务时，先核对现有 Caddyfile、证书目录和服务覆盖配置，再迁移到专用账号。 [Caddy 官方 systemd 安装说明](https://caddyserver.com/docs/running#manual-installation)

   ```bash
   sudo install -m 0644 ./caddy.service /etc/systemd/system/caddy.service
   sudo systemctl daemon-reload
   systemctl show caddy -p User -p Group -p ExecStart -p ExecReload
   ```

   输出应有 `User=caddy` 和实际二进制路径。完成前面的域名、`.env` 和网络配置后，第 5 步的部署脚本会启动 Caddy。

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

手动部署完成后，继续上面第 6–8 步配置访客 IP 和 Cloudflare。日后更新代码，按 [更新已运行的网站（保留现有数据）](../README.md#update-existing-site) 操作。

</details>
