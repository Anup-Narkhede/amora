# How to run this project

One script sets up everything: packages, database, demo data and the app. The only thing to install first is
**Node.js**.

## 1. Install Node.js

Download the **LTS** version from https://nodejs.org and install it with the normal options. If you already
have version 20.12 or newer, skip this. To check:

```bash
node --version
```

## 2. Unzip the project

Unzip it fully before running anything. On Windows, right-click the zip and choose **Extract All**, into a short
path such as `C:\hms`, because Windows can fail on very long paths.

## 3. Start it

Open a terminal in the `hms` folder and run the line for your computer.

**Windows** (or double-click `start-windows.bat`)

```bat
start-windows.bat
```

In PowerShell, type `.\start-windows.bat`. If Windows shows "Windows protected your PC", choose **More info**,
then **Run anyway**.

**Mac**

```bash
bash start.sh
```

You can also double-click `start-mac.command`. If the Mac blocks it because it was downloaded, use the line above.

**Linux** (as a normal user, not with `sudo`)

```bash
bash start.sh
```

The first start takes a few minutes and needs the internet. After that it's quick. Your browser opens by itself;
if it doesn't, open the address shown in the window, usually http://localhost:3000.

## 4. Sign in

Choose any staff member and enter the demo PIN **1234**. Everything in it is demo data, stored only on your
computer.

## Stop and start again

Press **Ctrl+C** in the window to stop. Run the same script to start again. Your data is kept.

## If something goes wrong

| Problem | What to do |
|---|---|
| "Node.js is not installed" | Install it from https://nodejs.org, then open a **new** terminal |
| "needs Node.js 20.12 or newer" | Install the LTS version over the old one |
| Packages could not be installed | Check the internet connection. On an office network, a proxy or firewall may block it. |
| Windows: the database doesn't start | Install the [Visual C++ Redistributable (x64)](https://aka.ms/vs/17/release/vc_redist.x64.exe), then run it again |
| Windows on an ARM computer | Install the **x64** version of Node.js |
| Linux: "refuses to run as root" | Run it as a normal user, without `sudo` |
| Port 3000 or 5433 is already used | Nothing. The script uses the next free one. |
| Start again with fresh demo data | `npm run db:reset`. **This deletes everything you entered.** |

## By hand, if you'd rather not use the script

The same three commands work on Windows, Mac and Linux:

```bash
npm ci
```

```bash
npm run db:start
```

```bash
npm run dev
```

The [README](README.md) explains how the project is built. To put it online for real use, follow
[DEPLOY.md](DEPLOY.md) instead: this way of running it is only for your own computer.
