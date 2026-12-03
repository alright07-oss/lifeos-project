const cloudinary = require('cloudinary').v2;
const env = require('./env');
const ApiError = require('../utils/ApiError');

const isConfigured = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET
);

if (isConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

async function uploadBuffer(buffer, folder = 'lifeos') {
  if (!isConfigured) {
    throw ApiError.serviceUnavailable('Cloudinary storage is not configured on this server');
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'auto' },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          format: result.format,
          bytes: result.bytes,
        });
      }
    );
    stream.end(buffer);
  });
}

async function deleteAsset(publicId) {
  if (!isConfigured || !publicId) return null;
  return cloudinary.uploader.destroy(publicId);
}

module.exports = {
  cloudinary,
  isConfigured,
  uploadBuffer,
  deleteAsset,
};
