const Camera = require('../models/Camera');

// Find all cameras within radius meters of a lat/lng point
const getCamerasInRadius = async (lat, lng, radiusMeters = 2000) => {
  const cameras = await Camera.find({
    location: {
      $near: {
        $geometry: { type: 'Point', coordinates: [lng, lat] },
        $maxDistance: radiusMeters,
      },
    },
    status: { $ne: 'offline' },
  });
  return cameras;
};

module.exports = { getCamerasInRadius };
