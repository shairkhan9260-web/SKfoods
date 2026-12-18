const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const menu = require("./menu.json");
if (fs.existsSync(path.join(__dirname, ".env")))
  process.loadEnvFile(path.join(__dirname, ".env"));
const demo = process.argv.includes("--demo");
const key = process.env.ADMIN_KEY || crypto.randomBytes(18).toString("hex");
let orders, client, storagePromise;
function check(ok, msg = "Invalid order", status = 400) {
  if (!ok) throw Object.assign(new Error(msg), { status });
}
function clean(v, n, max) {
  check(
    typeof v === "string" && v.trim().length >= n && v.length <= max,
    "Please check the delivery details",
  );
  return v.trim();
}
function price(items) {
  check(Array.isArray(items) && items.length && items.length <= 40);
  return items.map((row) => {
    check(row && typeof row === "object");
    const { id, qty, extras = [], custom = false } = row;
    check(
      typeof custom === "boolean" &&
        Number.isInteger(id) &&
        id >= 0 &&
        id < 3 &&
        Number.isInteger(qty) &&
        qty >= 1 &&
        qty <= 20,
    );
    check(
      Array.isArray(extras) &&
        extras.length <= (custom ? menu.extras.length : 0) &&
        new Set(extras).size === extras.length,
    );
    let [name, unit] = (custom ? menu.sizes : menu.burgers)[id];
    const additions = extras.map((i) => {
      check(Number.isInteger(i) && menu.extras[i]);
      unit += menu.extras[i][1];
      return menu.extras[i][0];
    });
    return { name, unit, qty, additions };
  });
}
async function body(req) {
  check(req.headers["content-type"]?.split(";")[0] === "application/json");
  let data = "";
  req.setEncoding("utf8");
  for await (const c of req) {
    data += c;
    check(data.length < 32000);
  }
  try {
    return JSON.parse(data) || {};
  } catch {
    check(false);
  }
}
function staticFile(req, res, url) {
  if (url === "/") url = "/index.html";
  if (url === "/admin") url = "/admin.html";
  check(
    /^\/(img\/)?[\w.-]+\.(html|js|css|woff2|webp|mp4)$/.test(url),
    "Missing file",
    404,
  );
  const f = path.join(__dirname, "public", url);
  check(fs.existsSync(f), "Missing file", 404);
  const size = fs.statSync(f).size;
  const type = {
    html: "text/html; charset=utf-8",
    js: "text/javascript",
    css: "text/css",
    woff2: "font/woff2",
    mp4: "video/mp4",
    webp: "image/webp",
  }[url.split(".").pop()];
  let start = 0,
    end = size - 1;
  const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  if (range) {
    start = Number(range[1]);
    if (range[2]) end = Math.min(end, Number(range[2]));
    check(start <= end, "Invalid range", 416);
    res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
  }
  res.writeHead(range ? 206 : 200, {
    "Content-Type": type,
    "Content-Length": end - start + 1,
    "Accept-Ranges": "bytes",
  });
  fs.createReadStream(f, { start, end }).pipe(res);
}
async function handler(req, res) {
  const send = (data, status = 200) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  try {
    const url = req.url.split("?")[0],
      method = req.method;
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    );
    if (method === "GET" && url === "/api/menu") return send({ ...menu, demo });
    if (url === "/api/orders" && method === "POST") {
      const b = await body(req),
        items = price(b.items);
      const name = clean(b.name, 2, 80),
        phone = clean(b.phone, 7, 22),
        address = clean(b.address, 8, 300);
      check(
        /^\+?[\d ()-]+$/.test(phone) &&
          /^\d{7,15}$/.test(phone.replace(/\D/g, "")),
        "Check your phone number",
      );
      check(typeof b.token === "string" && /^[a-f0-9-]{36}$/.test(b.token));
      const total = items.reduce((sum, i) => sum + i.unit * i.qty, 0);
      const order = {
        _id: b.token,
        name,
        phone,
        address,
        items,
        total,
        status: menu.statuses[0],
        created: new Date(),
      };
      await ensureStorage();
      let saved;
      if (demo) {
        saved = orders.get(order._id) || order;
        orders.set(order._id, saved);
        persist();
      } else
        saved = await orders.findOneAndUpdate(
          { _id: order._id },
          { $setOnInsert: order },
          { upsert: true, returnDocument: "after" },
        );
      return send({ number: saved._id.slice(0, 8), total: saved.total }, 201);
    }
    if (url === "/api/orders" && ["GET", "PATCH"].includes(method)) {
      check(
        req.headers.authorization === "Bearer " + key,
        "Invalid kitchen key",
        401,
      );
      await ensureStorage();
      if (method === "GET")
        return send(
          demo
            ? [...orders.values()].reverse().slice(0, 100)
            : await orders.find().sort({ created: -1 }).limit(100).toArray(),
        );
      const { id, status } = await body(req);
      check(typeof id === "string" && menu.statuses.includes(status));
      if (demo) {
        check(orders.has(id));
        orders.get(id).status = status;
        persist();
      } else
        check(
          (await orders.updateOne({ _id: id }, { $set: { status } }))
            .matchedCount,
        );
      return send({ status });
    }
    if (method === "GET") return staticFile(req, res, url);
    send({ error: "Unknown route" }, 404);
  } catch (e) {
    send(
      { error: e.status ? e.message : "Storage unavailable. Please retry." },
      e.status || 503,
    );
  }
}
const server = http.createServer(handler);
async function ensureStorage() {
  if (demo) {
    if (!orders)
      orders = new Map(
        fs.existsSync(path.join(__dirname, "demo-orders.json"))
          ? JSON.parse(fs.readFileSync(path.join(__dirname, "demo-orders.json")))
          : [],
      );
    return;
  }
  if (orders) return;
  if (!storagePromise)
    storagePromise = (async () => {
      const uri = process.env.MONGODB_URI || process.env.MONGO_URL;
      check(uri, "Storage unavailable. Please retry.", 503);
      const { MongoClient } = require("mongodb");
      client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
      await client.connect();
      orders = client
        .db(
          process.env.DB_NAME ||
            (/\/[^/?]+(?:\?|$)/.test(uri.split("://")[1].split("?")[0])
              ? undefined
              : "skfoods"),
        )
        .collection("orders");
      await orders.createIndex({ created: -1 });
    })();
  try {
    await storagePromise;
  } catch (e) {
    storagePromise = undefined;
    throw e;
  }
}
function persist() {
  fs.writeFileSync(path.join(__dirname, "demo-orders.tmp"), JSON.stringify([...orders]));
  fs.renameSync(
    path.join(__dirname, "demo-orders.tmp"),
    path.join(__dirname, "demo-orders.json"),
  );
}
async function start() {
  await ensureStorage();
  server.listen(
    Number(process.env.PORT || 3000),
    process.env.HOST || "127.0.0.1",
    () => {
      console.log(
        "SK Foods",
        demo ? "LOCAL DEMO" : "MongoDB connected",
        "http://localhost:" + server.address().port,
      );
      if (!process.env.ADMIN_KEY) console.log("Private /admin key:", key);
    },
  );
}
if (require.main === module)
  start().catch((e) => {
    console.error(
      "MongoDB connection failed. Check URL, credentials and IP access.",
      e.name,
    );
    process.exit(1);
  });
module.exports = handler;
module.exports.price = price;
