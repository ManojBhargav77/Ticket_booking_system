const jwt = require("jsonwebtoken");
const secret = process.env.MY_SECRET_KEY || "ticket_booking_secret_key";

module.exports = (req, res, next) => {
  const authHeader = req.get("Authorization");

  if (!authHeader) {
    const error = new Error("Not authenticated: Missing Authorization header");
    error.statusCode = 401;
    return next(error);
  }

  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") {
    const error = new Error("Not authenticated: Invalid Authorization format");
    error.statusCode = 401;
    return next(error);
  }

  const token = parts[1];

  let decodedToken;
  try {
    decodedToken = jwt.verify(token, secret);
  } catch (error) {
    error.statusCode = 401;
    error.message = "Not authenticated: Invalid or expired token";
    return next(error);
  }

  if (!decodedToken) {
    const error = new Error("Not authenticated");
    error.statusCode = 401;
    return next(error);
  }

  req.id = decodedToken.userId;
  req.email = decodedToken.email;
  req.name = decodedToken.name;
  req.role = decodedToken.userRole;
  next();
};
