# SK Foods

## Windows par shuru karein

1. ZIP ko Extract All karein. Node.js 22.13+ ya 24 LTS install karein. Docker ki zaroorat nahi hai.
2. Jis folder mein package.json hai, wahan PowerShell kholein. Pehli dafa internet ke saath `npm.cmd ci` chalayein.
3. `notepad .env` se file kholein aur MONGODB_URI= ke baad apna poora MongoDB URL paste karein. File save karein. Agar .env missing hai to pehle `Copy-Item .env.example .env` chalayein.
4. `npm.cmd start` chalayein. Browser mein http://localhost:3000 kholein. Server band karne ke liye Ctrl+C dabayein.

Example for local MongoDB (MongoDB service must be running)

    MONGODB_URI=mongodb://127.0.0.1:27017/skfoods
    PORT=3000

Atlas ke liye database user ka driver URL use karein. Password ke special characters URL-encode karein. Apna IP Atlas network access mein allow karein. Database user ko selected database ka readWrite access chahiye. Database defaults to skfoods if the URI has no database. DB_NAME can override this. Restart after edits. Never share your filled .env.

## Orders

Open http://localhost:3000/admin and paste the private key printed in your server terminal. Set ADMIN_KEY in .env to a long random secret if you want a fixed key. Refresh orders to see new entries. Selecting a status saves it immediately. The kitchen shows the latest 100 orders.

To try without MongoDB, run `npm.cmd run demo`. Demo orders are written to demo-orders.json and stay separate from MongoDB. Use fictional details for tests. Normal start requires MongoDB and never silently switches to demo.

## Project

- public/ contains the responsive storefront and kitchen. Scroll to scrub the griddle film or use Menu to skip. Cart is stored in the browser. Visual previews are representative, with exact extras listed in text.
- server.cjs serves the UI, GET /api/menu, POST /api/orders and authenticated GET/PATCH /api/orders. Order tokens prevent duplicate submissions on retry. Orders are stored in the orders collection.
- menu.json controls the three burgers, three sizes, six extras, prices in USD and order statuses. Keep the array order when editing. Restart and reload to update. Use npm.cmd test for pricing and validation tests.
- Assets include footage and small ingredient thumbnails derived from your supplied recording, newly generated food photos and Chakra Petch (see FONT-LICENSE.txt). Confirm rights to the recorded material before public use. Some footage contains original lettering and a pointer.
- Sample menu, descriptions and story should be reviewed before accepting orders. Checkout records cash-on-delivery orders. There is no online payment, courier dispatch, email or SMS integration.
- Local use defaults to 127.0.0.1. Before public deployment configure HOST as needed, HTTPS, request throttling, private admin access, backups and a privacy/retention policy. Keep customer information and keys private.

## Vercel

1. In Vercel, import the GitHub repository and set **Root Directory** to `SK-Foods`.
2. Keep the Framework Preset as **Other**. `vercel.json` serves `public/` as the site and routes `/api/*` through the Node.js function.
3. Add `MONGODB_URI` and a long random `ADMIN_KEY` under **Project Settings → Environment Variables** for Production. Add Preview too if you want preview deployments to save orders.
4. Redeploy after setting the variables. The `.env` file is for local use and is not uploaded.
