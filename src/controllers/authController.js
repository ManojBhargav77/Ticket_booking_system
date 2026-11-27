const { User } = require("../db/models");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { validationResult } = require("express-validator");
require("dotenv").config();

const secret = process.env.MY_SECRET_KEY || "ticket_booking_secret_key";
const bcryptSalt = process.env.BCRYPT_SALT || 10;

const signup = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const error = new Error("Validation failed");
    error.statusCode = 422;
    error.data = errors.array();
    return next(error);
  }

  const { email, password, name } = req.body;
  // Security fix: ignore client-supplied role to prevent privilege escalation; always default to 'user'
  const role = "user";

  bcrypt
    .hash(password, +bcryptSalt)
    .then((hashedPassword) => {
      return User.create({
        user_name: name,
        user_role: role,
        user_email: email,
        user_password: hashedPassword,
      });
    })
    .then((user) => {
      return res.status(201).json({
        status: "success",
        data: {
          id: user.id,
          name: user.user_name,
          email: user.user_email,
          role: user.user_role,
        },
        message: "Signup successful",
      });
    })
    .catch((error) => {
      if (!error.statusCode) {
        error.statusCode = 400;
      }
      error.message = error.message || "User account creation failed";
      return next(error);
    });
};

const login = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const error = new Error("Invalid credentials");
    error.statusCode = 400;
    error.data = errors.array();
    return next(error);
  }

  const { email, password } = req.body;
  let loggedInUser;

  User.findOne({
    where: {
      user_email: email,
    },
  })
    .then((user) => {
      if (!user) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401;
        throw error;
      }
      loggedInUser = user;
      return bcrypt.compare(password, user.user_password);
    })
    .then((isEqual) => {
      if (!isEqual) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401;
        throw error;
      }

      const token = jwt.sign(
        {
          email: loggedInUser.user_email,
          name: loggedInUser.user_name,
          userId: loggedInUser.id,
          userRole: loggedInUser.user_role,
        },
        secret,
        {
          expiresIn: "4h",
        }
      );

      // Set cookie with 4 hours expiry matching JWT lifetime
      res.cookie("token", token, {
        httpOnly: true,
        maxAge: 4 * 60 * 60 * 1000,
      });

      return res.status(200).json({
        status: "success",
        message: "Login successful!",
        data: {
          token: token,
          user_id: loggedInUser.id,
          email: loggedInUser.user_email,
          name: loggedInUser.user_name,
          role: loggedInUser.user_role,
        },
      });
    })
    .catch((error) => {
      if (!error.statusCode) {
        error.statusCode = 500;
      }
      return next(error);
    });
};

const logout = async (req, res, next) => {
  res.clearCookie("token");

  return res.status(200).json({
    status: "success",
    message: "User successfully logged out",
    data: {},
  });
};

module.exports = { signup, login, logout };
