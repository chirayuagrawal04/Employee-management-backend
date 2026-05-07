//passwordHash.js
// This file is responsible to hash the password before storing and compare the hash password

const bcrypt = require("bcrypt");
const { hash, compare } = bcrypt;

const SALT_ROUNDS = 12;

const hashPassword = async (password) => {
  try {
    // Generate hash with a cost factor of 12
    const hashedPassword = await hash(password, SALT_ROUNDS);

    // Verify the hash was generated correctly
    const isValid = await compare(password, hashedPassword);
    if (!isValid) {
      throw new Error("Hash verification failed");
    }

    return hashedPassword;
  } catch (error) {
    throw new Error(`Password hashing failed: ${error.message}`);
  }
};

const compareHashPassword = async (password, hashedPassword) => {
  try {
    const isPasswordValid = await compare(password, hashedPassword);

    return isPasswordValid;
  } catch (error) {
    throw new Error(`Password comparison failed: ${error.message}`);
  }
};

module.exports = { hashPassword, compareHashPassword };