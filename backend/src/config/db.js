const mongoose = require("mongoose");
const env = require("./env");

async function connectDatabase() {
  const uri = env.mongoUri;
  if (!uri) {
    throw new Error("Hãy cấu hình MONGODB_URI hoặc MONGO_URI trong backend/.env.");
  }
  if (env.isProduction && /^mongodb(?:\+srv)?:\/\/(localhost|127\.0\.0\.1)([:/]|$)/i.test(uri)) {
    throw new Error(
      "Render không thể kết nối MongoDB localhost; hãy dùng URI MongoDB Atlas trong MONGODB_URI hoặc MONGO_URI.",
    );
  }
  await mongoose.connect(uri);
  console.info(`Đã kết nối MongoDB: ${mongoose.connection.name}`);
}

module.exports = connectDatabase;
