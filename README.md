# Decathlon FG Stock Dashboard

This repository hosts the static dashboard frontend on GitHub Pages. Live stock data continues to come from the Google Sheets `DATA` tab through the Google Apps Script JSONP endpoint.

## Files
- `index.html` — GitHub Pages dashboard frontend.
- `apps-script/Code.gs` — server code to paste into the existing Google Apps Script project.

## One-time Google Apps Script setup
1. Open the existing Apps Script project connected to the stock spreadsheet.
2. Replace the contents of `Code.gs` with `apps-script/Code.gs` from this repository.
3. Save the project.
4. Choose **Deploy → Manage deployments → Edit** on the existing web app deployment.
5. Select **New version**, keep the web app access settings the same as the current working dashboard, and deploy.
6. Copy the deployed `/exec` URL. It must be the same URL configured in `index.html` as `API_URL`.

The API uses JSONP (`?api=1`) so a static GitHub Pages site can request the data without CORS configuration. The existing spreadsheet ID and data calculations are retained.

## Enable GitHub Pages
In the repository, open **Settings → Pages**. Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`, then save. GitHub will show the published site URL when deployment completes.

> Keep the Apps Script web app access setting appropriate for the intended dashboard audience. Anyone who can access the public dashboard may also be able to see the stock data returned by its API.