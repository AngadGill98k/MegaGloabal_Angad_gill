const mongoose = require("mongoose");

const db = async () => {
  try {
    await mongoose.connect("mongodb://127.0.0.1:27017/testdb");

    console.log("MongoDB Connected");
  } catch (error) {
    console.log("Database Error:", error.message);
    process.exit(1);
  }
};

module.exports = db;