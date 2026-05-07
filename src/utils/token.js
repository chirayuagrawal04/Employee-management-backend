const jwt = require("jsonwebtoken");

const { sign, verify } = jwt;

//Generate Token
const generateToken = (key, value) => {
  return sign({ [key]: value }, process.env.SECRET_KEY, { expiresIn: "15h" });
};

//verify token received from http request
const verifyToken = (token) => {
  return verify(token, process.env.SECRET_KEY);
};

module.exports = { generateToken, verifyToken };