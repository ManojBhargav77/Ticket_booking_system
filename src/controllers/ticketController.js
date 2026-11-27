const { validationResult } = require("express-validator");
const crypto = require("crypto");
const { Resend } = require("resend");
const sequelize = require("../config/database");
const { Ticket, UserEvent, Event } = require("../db/models");

const resend = new Resend(process.env.RESEND_API_KEY || "dummy_key");
const resendEmail = process.env.RESEND_EMAIL;

const getTickets = (req, res, next) => {
  Ticket.findAll({
    where: {
      user_id: req.id,
    },
  })
    .then((tickets) => {
      return res.status(200).json({
        status: "success",
        message: "Tickets data fetched successfully",
        data: tickets,
      });
    })
    .catch((error) => {
      if (!error.statusCode) {
        error.statusCode = 500;
      }
      error.message = "Failed to fetch tickets data";
      return next(error);
    });
};

const createTicket = async (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(422).json({
      status: "error",
      message: "Invalid data received",
      errors: errors.array(),
    });
  }

  const userEmail = resendEmail || req.email;
  const userName = req.name;
  const user_id = req.id;
  const event_id = req.body.event_id;
  const seats_reserved = Number(req.body.seats_reserved);
  const ticket_type = req.body.ticket_type;
  let calculatedTicketPrice = 0;
  const ticket_serial = crypto.randomUUID({ disableEntropyCache: true });

  let ticketCreationResponse;

  try {
    // Wrap entire check-and-book workflow in a database transaction with row-level locking
    await sequelize.transaction(async (t) => {
      // 1. Fetch event with pessimistic row-level lock (SELECT ... FOR UPDATE)
      const event = await Event.findByPk(event_id, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!event) {
        const error = new Error("Event not found");
        error.statusCode = 404;
        throw error;
      }

      // Check available seats under lock
      if (event.available_seats <= 0) {
        const error = new Error("Event is fully booked");
        error.statusCode = 409;
        throw error;
      }

      if (event.available_seats < seats_reserved) {
        const error = new Error(
          `Only ${event.available_seats} seats are currently available`
        );
        error.statusCode = 409;
        throw error;
      }

      // 2. Check per-user limit of 5 seats per event under lock
      const userExistingTickets = await Ticket.findAll({
        where: {
          event_id: event_id,
          user_id: user_id,
        },
        transaction: t,
      });

      const totalSeatsReserved = userExistingTickets.reduce(
        (total, reservation) => total + reservation.seats_reserved,
        0
      );
      const remaining_reservations = 5 - totalSeatsReserved;

      if (remaining_reservations <= 0) {
        const error = new Error(
          "Ticket reservation limit per event exceeded (maximum 5 seats per event)"
        );
        error.statusCode = 403;
        throw error;
      }

      if (seats_reserved > remaining_reservations) {
        const error = new Error(
          `You can only reserve up to ${remaining_reservations} more seats for this event.`
        );
        error.statusCode = 403;
        throw error;
      }

      // 3. Compute price on server side (ignore user-provided price)
      if (ticket_type === "vip") {
        calculatedTicketPrice = event.ticket_price_vip * seats_reserved;
      } else {
        calculatedTicketPrice = event.ticket_price_regular * seats_reserved;
      }

      // 4. Create the new ticket
      ticketCreationResponse = await Ticket.create(
        {
          user_id: user_id,
          event_id: event_id,
          seats_reserved: seats_reserved,
          ticket_type: ticket_type,
          ticket_price: calculatedTicketPrice,
          ticket_serial: ticket_serial,
        },
        { transaction: t }
      );

      // 5. Atomic decrement of available seats
      await event.decrement("available_seats", {
        by: seats_reserved,
        transaction: t,
      });

      // 6. Record user-event relation
      await UserEvent.create(
        {
          user_id: user_id,
          event_id: event_id,
        },
        { transaction: t }
      );
    });

    // 7. Send email asynchronously AFTER the transaction commits successfully
    if (process.env.RESEND_API_KEY && userEmail) {
      resend.emails
        .send({
          from: "onboarding@resend.dev",
          to: userEmail,
          subject: "Ticket Reserved Successfully",
          html: `<p>Congrats, <strong>${userName}</strong>! You have reserved ${seats_reserved} ${ticket_type} ticket(s). Serial: <code>${ticket_serial}</code></p>`,
        })
        .catch((emailErr) => {
          console.warn("Async email sending failed:", emailErr.message);
        });
    }

    return res.status(201).json({
      status: "success",
      message: "Ticket created successfully",
      data: ticketCreationResponse,
    });
  } catch (error) {
    if (!error.statusCode) {
      error.statusCode = 422;
    }
    return next(error);
  }
};

const getTicketById = (req, res, next) => {
  const ticketId = req.params.ticketId;

  Ticket.findByPk(ticketId)
    .then((ticket) => {
      if (!ticket) {
        return res.status(404).json({
          status: "failed",
          message: "No ticket found",
          data: null,
        });
      }
      return res.status(200).json({
        status: "success",
        message: "Ticket data fetched successfully",
        data: ticket,
      });
    })
    .catch((error) => {
      if (!error.statusCode) {
        error.statusCode = 500;
      }
      return next(error);
    });
};

const verifyTicket = (req, res, next) => {
  const ticketSerial = req.body.ticket_serial;

  if (!ticketSerial) {
    return res.status(400).json({
      status: "failed",
      message: "ticket_serial is required",
      data: null,
    });
  }

  Ticket.findOne({
    where: { ticket_serial: ticketSerial },
  })
    .then((ticket) => {
      if (!ticket) {
        return res.status(404).json({
          status: "failed",
          message: "Ticket is invalid or not found. Cross check serial and try again.",
          data: null,
        });
      }
      return res.status(200).json({
        status: "success",
        message: "Ticket is valid",
        data: ticket,
      });
    })
    .catch((error) => {
      if (!error.statusCode) {
        error.statusCode = 500;
      }
      error.message = "Ticket verification failed";
      return next(error);
    });
};

module.exports = {
  createTicket,
  getTicketById,
  getTickets,
  verifyTicket,
};
