# FreeXrayNode — Enzonic 免费 Xray 节点

在免费平台 **Enzonic Deploy** 上部署一个 **Xray-core 内核**的 VLESS 节点。Node 只做外壳（发订阅、转发连接、守护进程），真正的节点流量由官方 Xray-core 处理，**稳定、快速**。不用买服务器，不用绑卡，全程点鼠标。

## 部署前准备

1. 注册一个 [Enzonic](https://deploy.enzonic.com) 账号（免费版不用绑卡，150GB/月流量）
2. 生成一个 UUID（就是你节点的密码，不要告诉别人）。Windows 按 `Win+R` 输入 `powershell` 回车，粘贴这一行回车：

```powershell
[guid]::NewGuid().ToString()
```

把生成的那串字符复制保存好，下面要用。

## 方式一：上传 zip（推荐小白）

不用 GitHub 账号，三步搞定。

1. 点这个直链下载部署包 zip：[FreeXrayNode-main.zip](https://github.com/KJGX66F/FreeXrayNode/archive/refs/heads/main.zip)
2. 打开 Enzonic 控制台 → **New project** → 选择上传 zip，把刚下载的文件拖进去
3. 添加环境变量：名字填 `UUID`，值填你刚才生成的 UUID
4. 点部署。部署后会自动下载官方 Xray-core 内核（约 35MB，校验官方 SHA256），多等一两分钟
5. 以后上传新版本后，记得点 **Promote to production** 才会生效

## 方式二：连接 GitHub（适合想自动更新的）

更新时点一下同步就自动重新部署，不用再手动传 zip。

1. 打开本仓库，点右上角 **Fork**，把仓库复制到你自己账号下
2. 打开 Enzonic 控制台 → **New project** → 选择连接 GitHub，按提示授权 Enzonic 的 GitHub App
3. 选择你刚 Fork 的那个仓库
4. 添加环境变量：名字填 `UUID`，值填你的 UUID，然后部署
5. 以后本仓库更新了，去你的 Fork 页面点 **Sync fork**，Enzonic 会自动重新部署新版

## 拿到订阅链接

部署完成后你会得到一个域名，形如 `你的项目名.enzonic.dev`。订阅链接是：

```
https://你的项目名.enzonic.dev/你的UUID/sub
```

把这条加到 v2rayN / v2rayNG 的订阅里，更新订阅能看到 **54 个节点**（1 个直连 + 36 个 Cloudflare 优选 IP + 17 个优选域名），全选测速，挑延迟最低的用，一个抖了换下一个。Clash / mihomo 用户在订阅链接后面加 `?target=clash`，sing-box 加 `?target=singbox`，带自动选择组。浏览器打开 `https://你的项目名.enzonic.dev/你的UUID` 也能看到全部订阅链接。

## 为什么稳定快速

- **真内核**：流量由官方 Xray-core（固定版本 v26.11.9）处理，不是 JS 手写转发，效率和兼容性都好得多
- **自动守护**：Xray 进程万一崩了，外壳会自动拉起，退避重试，不用你管
- **内核校验**：下载时校验官方公布的 SHA256，文件不对直接拒绝运行
- **零依赖**：外壳只用 Node 内置模块，没有第三方包，不会因为依赖出问题部署失败
- **路径保密**：WebSocket 路径和订阅地址都带你的 UUID，别人扫不到

## 注意事项

- **不要自己添加名为 `HOST` 的环境变量**，平台占用了这个名字
- 环境变量只填 `UUID` 一个就够了，其他全部默认
- 免费版闲置 15 分钟会休眠，唤醒后第一次连接会慢几秒，属于正常现象。想保活可以用 UptimeRobot 等免费监控每 5 分钟访问一次 `https://你的项目名.enzonic.dev/healthz`
- 免费版每月 150GB 流量，日常使用足够，别拿来跑大流量下载
- 订阅链接里有你的 UUID，等于节点密码，不要发到公开场合；泄露了就换一个 UUID 重新部署
- 不要在平台上跑探针之类的保活程序，容易被封号

## 说明

- 内核为 [XTLS/Xray-core](https://github.com/XTLS/Xray-core) 官方发行版，部署时从官方仓库下载
- Enzonic 条款允许运行代理/VPN 类软件，但免费平台随时可能调整政策，建议当作备用节点，不要只依赖这一个
