// =========================================================================
// PUPili Foods — api/config.js
// Safely exposes public browser configuration (Google Maps JS API Key & Map ID)
// from Vercel Environment Variables / .env.local without hardcoding keys.
// =========================================================================
module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');

  return res.status(200).json({
    ok: true,
    googleMapsApiKey: (
      process.env.GOOGLE_MAPS_API_KEY ||
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
      ''
    ).trim(),
    googleMapId: (process.env.GOOGLE_MAP_ID || 'DEMO_MAP_ID').trim()
  });
};