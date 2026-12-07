# Deploying Vino Value to Hostinger from GitHub

The site is static: Hostinger only has to copy the repository files into the subdomain's folder.
`main` deploys to production at **https://vino-value.26cubes.com**. `staging` is kept for testing
changes before they are merged into `main`.

## 1. Repository and branches (GitHub)

- Repository: `vino-value` in the GitHub account that will own it.
- Branches: `main` (production) and `staging` (pre-release). Work lands on `staging` first, then is
  merged into `main`.

## 2. Subdomain (Hostinger hPanel)

1. hPanel → **Websites** → 26cubes.com → **Domains → Subdomains**.
2. Create `vino-value` (gives `vino-value.26cubes.com`). Note the folder it creates, usually
   `public_html/vino-value` or `domains/26cubes.com/public_html/vino-value`.
3. Empty that folder in the File Manager (Hostinger may put a default file there). Git deploy needs
   an empty folder.
4. Make sure SSL is active for the subdomain (hPanel → **Security → SSL**). The `.htaccess` redirects
   all traffic to HTTPS.

## 3. Connect Git (Hostinger hPanel)

1. hPanel → **Advanced → GIT**.
2. If the repository is private: copy the SSH key Hostinger shows, and add it in GitHub →
   repository **Settings → Deploy keys** (read-only is enough).
3. Create the deployment:
   - Repository: `git@github.com:<account>/vino-value.git`
   - Branch: `main`
   - Directory: the subdomain folder from step 2.
4. Click **Deploy** once and open https://vino-value.26cubes.com.
5. Turn on **Auto Deployment**. Hostinger shows a webhook URL: add it in GitHub → repository
   **Settings → Webhooks** (content type `application/json`, push events). Every push to `main` then
   redeploys the site.

Optional: create a second subdomain (for example `staging-vino-value.26cubes.com`) and a second Git
deployment from the `staging` branch, to preview changes before merging.

## 4. Check after deploying

- The welcome screen loads, the padlock shows HTTPS, and "Try the demo" opens the app.
- Files under `tests/` and dotfiles return 403 (blocked by `.htaccess`).
