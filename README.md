# Epirus Social Studio

Staff tool that turns live products from [epiruscomputers.co.za](https://www.epiruscomputers.co.za/) into Facebook and Instagram posts. The shop itself is not changed.

## Daily use

1. Open the studio URL and bookmark it for the shop team.
2. Search a product, pick a current special, or paste a product link.
3. Check the image and edit the caption if you want.
4. Click **Post to Facebook** or **Post to Instagram**.
5. In Meta Business Suite, upload the downloaded image, paste the caption, and publish.

Facebook downloads a landscape image (1200×630). Instagram downloads a square image (1080×1080). Portrait and story sizes are there when you need them.

Prices, photos, and specs come from the live shop. A post is not published until someone confirms it in Meta Business Suite.

## Keep it staff-only

After this site is deployed, turn on Netlify password protection. That setting lives in the Netlify dashboard, not in this repo.

1. Open the studio site in Netlify.
2. Go to **Project configuration → Access & security → Visitor access**.
3. Enable password protection and choose a password the shop team will share.
4. On the Free plan, password protection may be unavailable. In that case set the project visibility to **Private** and invite the staff emails instead.

Dashboard: https://app.netlify.com/

## Local preview

```bash
npm install
npm run dev
```

## Deploy

Create a new Netlify site from this repo. The build command is `npm run build` and the publish directory is `dist`, already set in `netlify.toml`.

Give the team the production URL to bookmark. Add a single “Social Studio” link in the shop admin or footer later if you want it one click away. No shop rebuild is required.
