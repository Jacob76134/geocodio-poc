const form = document.getElementById('upload-form');
const fileInput = document.getElementById('csv-input');
const fileNameLabel = document.getElementById('file-name');
const submitBtn = document.getElementById('submit-btn');
const statusEl = document.getElementById('status');

const map = L.map('map').setView([39.5, -98.35], 4);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
}).addTo(map);

let markersLayer = L.layerGroup().addTo(map);

fileInput.addEventListener('change', () => {
  fileNameLabel.textContent = fileInput.files[0]?.name || 'Choose a CSV file…';
});

function setStatus(message, kind) {
  statusEl.textContent = message;
  statusEl.className = 'status' + (kind ? ` ${kind}` : '');
}

function plotDealers(dealers) {
  markersLayer.clearLayers();
  const bounds = [];

  dealers.forEach((d) => {
    const marker = L.marker([d.lat, d.lng]);
    const website = d.website
      ? `<a href="${d.website}" target="_blank" rel="noopener">${d.website}</a>`
      : '';
    marker.bindPopup(`
      <div class="popup-name">${d.name}</div>
      <div class="popup-address">${d.formattedAddress}</div>
      <div class="popup-meta">${d.phone || ''}${d.phone && website ? '<br>' : ''}${website}</div>
    `);
    marker.addTo(markersLayer);
    bounds.push([d.lat, d.lng]);
  });

  if (bounds.length) {
    map.fitBounds(bounds, { padding: [40, 40] });
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const file = fileInput.files[0];
  if (!file) return;

  submitBtn.disabled = true;
  setStatus('Geocoding addresses with Geocodio…');

  const formData = new FormData();
  formData.append('file', file);

  try {
    const res = await fetch('/api/geocode', { method: 'POST', body: formData });
    const data = await res.json();

    if (!res.ok) {
      setStatus(data.error || 'Something went wrong.', 'error');
      return;
    }

    plotDealers(data.plotted);

    const failedNote = data.failed.length ? `, ${data.failed.length} could not be geocoded` : '';
    setStatus(`Plotted ${data.plotted.length} of ${data.total} dealers${failedNote}.`, 'success');
  } catch (err) {
    setStatus(`Request failed: ${err.message}`, 'error');
  } finally {
    submitBtn.disabled = false;
  }
});
