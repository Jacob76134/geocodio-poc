require('dotenv').config();

const express = require('express');
const multer = require('multer');
const { parse } = require('csv-parse/sync');

const GEOCODIO_API_KEY = process.env.GEOCODIO_API_KEY;
const GEOCODIO_URL = 'https://api.geocod.io/v2/geocode';

if (!GEOCODIO_API_KEY) {
  console.error('Missing GEOCODIO_API_KEY. Copy .env.example to .env and add your key.');
  process.exit(1);
}

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

app.use(express.static('public'));

// Accept a handful of common header spellings so real-world dealer exports work without edits.
const HEADER_ALIASES = {
  name: ['name', 'dealer', 'dealer_name', 'company'],
  address: ['address', 'address1', 'street', 'street_address'],
  city: ['city'],
  state: ['state', 'state_province', 'province'],
  postal_code: ['postal_code', 'zip', 'zipcode', 'zip_code'],
  phone: ['phone', 'phone_number'],
  website: ['website', 'url', 'site'],
};

function pickField(row, key) {
  for (const alias of HEADER_ALIASES[key]) {
    for (const header of Object.keys(row)) {
      if (header.trim().toLowerCase() === alias) return (row[header] || '').trim();
    }
  }
  return '';
}

function buildAddressQuery(row) {
  const parts = [
    pickField(row, 'address'),
    pickField(row, 'city'),
    [pickField(row, 'state'), pickField(row, 'postal_code')].filter(Boolean).join(' '),
  ].filter(Boolean);
  return parts.join(', ');
}

app.post('/api/geocode', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No CSV file uploaded.' });
  }

  let rows;
  try {
    rows = parse(req.file.buffer, { columns: true, skip_empty_lines: true, trim: true });
  } catch (err) {
    return res.status(400).json({ error: `Could not parse CSV: ${err.message}` });
  }

  if (rows.length === 0) {
    return res.status(400).json({ error: 'CSV file has no data rows.' });
  }

  const dealers = rows.map((row) => ({
    name: pickField(row, 'name') || 'Unnamed dealer',
    phone: pickField(row, 'phone'),
    website: pickField(row, 'website'),
    query: buildAddressQuery(row),
  }));

  const queries = dealers.map((d) => d.query);

  let geocodeResults;
  try {
    const response = await fetch(`${GEOCODIO_URL}?api_key=${GEOCODIO_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(queries),
    });

    if (!response.ok) {
      const body = await response.text();
      return res.status(502).json({ error: `Geocodio API error (${response.status}): ${body}` });
    }

    const data = await response.json();
    geocodeResults = data.results;
  } catch (err) {
    return res.status(502).json({ error: `Failed to reach Geocodio: ${err.message}` });
  }

  const plotted = [];
  const failed = [];

  dealers.forEach((dealer, i) => {
    const match = geocodeResults[i]?.response?.results?.[0];
    if (match && match.location) {
      plotted.push({
        ...dealer,
        lat: match.location.lat,
        lng: match.location.lng,
        formattedAddress: match.formatted_address,
        accuracy: match.accuracy,
        accuracyType: match.accuracy_type,
      });
    } else {
      failed.push(dealer);
    }
  });

  res.json({ total: dealers.length, plotted, failed });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Dealer locator running at http://localhost:${PORT}`);
});
