# Airstream Dealer Locator

A small proof-of-concept: upload a CSV of dealer addresses, geocode them live with
[Geocodio](https://www.geocod.io), and plot them on a map.

## Running it

```bash
npm install
cp .env.example .env   # then add your Geocodio API key to .env
npm start
```

Open http://localhost:3000, upload a CSV (or use the "Download sample CSV" link on
the page for 81 real Airstream dealer addresses), and the app will geocode every row
in a single batch request to Geocodio and drop a pin for each one.

## CSV format

Only an `address` column is strictly required to geocode a row - everything else is
optional and just enriches the map popup. Column names are matched case-insensitively,
and a few common spellings are accepted for each field:

| Field | Accepted headers | Required |
|---|---|---|
| Address | `address`, `address1`, `street`, `street_address` | Yes |
| City | `city` | Recommended |
| State | `state`, `state_province`, `province` | Recommended |
| Postal code | `postal_code`, `zip`, `zipcode`, `zip_code` | Recommended |
| Name | `name`, `dealer`, `dealer_name`, `company` | No (falls back to "Unnamed dealer") |
| Phone | `phone`, `phone_number` | No |
| Website | `website`, `url`, `site` | No |

City/state/postal code aren't required, but omitting them makes the address more
ambiguous and can lower geocoding accuracy or cause a row to fail to match.

Example:

```csv
name,address,city,state,postal_code,phone,website
Airstream Charlotte,1107 Airport Road,Monroe,NC,28110,704-764-1643,https://www.airstreamcharlotte.com
```

Extra columns in your CSV are ignored - you don't need to strip anything out before
uploading.

## How it works

1. The browser uploads the CSV to `POST /api/geocode` (`server.js`).
2. The server parses it, builds one address string per row, and sends the whole batch
   to Geocodio's `/v2/geocode` endpoint in a single request.
3. Results are matched back to each row by position and returned as JSON (`plotted`
   rows with coordinates, `failed` rows that didn't match).
4. The frontend (`public/app.js`) renders the plotted dealers as markers on a
   Leaflet/OpenStreetMap map.

The Geocodio API key stays server-side (`.env`, gitignored) and is never exposed to
the browser.
