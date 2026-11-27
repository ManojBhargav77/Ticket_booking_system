const { Event, EventArchive } = require("../db/models");
const { validationResult } = require("express-validator");
const sequelize = require("../config/database");
const { invalidateEventsCache } = require("../services/redisClient");

const getEvents = (req, res, next) => {
  let client = req.redisClient;
  Event.findAll()
    .then(async (events) => {
      // Store in Redis cache if client is available (TTL: 1 day = 86400s)
      if (client && client.isOpen) {
        try {
          await client.set("events", JSON.stringify(events), {
            EX: 86400,
          });
        } catch (cacheErr) {
          console.warn("Failed to set events in Redis cache:", cacheErr.message);
        }
      }

      return res.status(200).json({
        status: "success",
        message: "Events data fetched successfully",
        data: events,
      });
    })
    .catch((error) => {
      if (!error.statusCode) {
        error.statusCode = 500;
      }
      error.message = "Failed to fetch events data";
      return next(error);
    });
};

const createEvent = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const error = new Error("Invalid data received");
    error.statusCode = 422;
    error.data = errors.array();
    return next(error);
  }

  const {
    event_name,
    event_description,
    start_date,
    end_date,
    max_attendees,
    ticket_price_vip,
    ticket_price_regular,
  } = req.body;
  const available_seats = max_attendees;

  if (Number(ticket_price_regular) >= Number(ticket_price_vip)) {
    return res.status(422).json({
      status: "failed",
      message: "VIP ticket price must be greater than regular ticket price",
      data: {},
    });
  }

  if (end_date && start_date > end_date) {
    return res.status(422).json({
      status: "failed",
      message: "start_date must be less than or equal to end_date",
      data: {},
    });
  }

  Event.create({
    event_name,
    event_description,
    start_date,
    end_date: end_date || null,
    max_attendees,
    available_seats,
    ticket_price_regular,
    ticket_price_vip,
    created_by: req.id,
  })
    .then(async (result) => {
      await invalidateEventsCache();
      return res.status(201).json({
        status: "success",
        message: "Event created successfully",
        data: result,
      });
    })
    .catch((error) => {
      if (!error.statusCode) {
        error.statusCode = 422;
      }
      error.message = "Event creation failed";
      return next(error);
    });
};

const getEventById = (req, res, next) => {
  Event.findByPk(req.params.eventId)
    .then((result) => {
      if (!result) {
        return res.status(404).json({
          status: "failed",
          message: "No event found",
          data: null,
        });
      }
      return res.status(200).json({
        status: "success",
        message: "Event data fetched successfully",
        data: result,
      });
    })
    .catch((error) => {
      if (!error.statusCode) {
        error.statusCode = 500;
      }
      error.message = "Can't find requested event";
      return next(error);
    });
};

const getEventAttendees = (req, res, next) => {
  return res.status(200).json({
    status: "success",
    message: "Event attendees fetched successfully",
    data: "event attendees data",
  });
};

const updateEvent = (req, res, next) => {
  const {
    event_name,
    event_description,
    start_date,
    end_date,
    max_attendees,
    available_seats,
    ticket_price_vip,
    ticket_price_regular,
  } = req.body;

  if (
    ticket_price_vip !== undefined &&
    ticket_price_regular !== undefined &&
    Number(ticket_price_regular) >= Number(ticket_price_vip)
  ) {
    return res.status(422).json({
      status: "failed",
      message: "VIP ticket price must be greater than regular ticket price",
      data: {},
    });
  }

  Event.upsert({
    id: req.params.eventId,
    event_name,
    event_description,
    start_date,
    end_date: end_date || null,
    max_attendees,
    available_seats,
    ticket_price_vip,
    ticket_price_regular,
  })
    .then(async (response) => {
      await invalidateEventsCache();
      return res.status(200).json({
        status: "success",
        message: "Event updated successfully",
        data: response,
      });
    })
    .catch((error) => {
      if (!error.statusCode) {
        error.statusCode = 500;
      }
      error.message = "Failed to update event";
      return next(error);
    });
};

const deleteEvent = (req, res, next) => {
  const eventId = req.params.eventId;

  Event.findByPk(eventId)
    .then(async (eventData) => {
      if (!eventData) {
        return res.status(404).json({
          status: "failed",
          message: "No event found",
          data: {},
        });
      }

      try {
        await sequelize.transaction(async (t) => {
          const deleteEventResult = await Event.destroy(
            {
              where: {
                id: eventId,
              },
            },
            { transaction: t }
          );

          await EventArchive.create(
            {
              id: eventId,
              event_name: eventData.event_name,
              event_description: eventData.event_description,
              start_date: eventData.start_date,
              end_date: eventData.end_date,
              max_attendees: eventData.max_attendees,
              ticket_price_regular: eventData.ticket_price_regular,
              ticket_price_vip: eventData.ticket_price_vip,
              created_by: eventData.created_by,
              deleted_by: req.id,
            },
            { transaction: t }
          );

          await invalidateEventsCache();

          return res.status(200).json({
            status: "success",
            message: "Event deleted successfully",
            data: {
              deletedItems: deleteEventResult,
            },
          });
        });
      } catch (error) {
        if (!error.statusCode) {
          error.statusCode = 500;
        }
        error.message = "Failed to delete event";
        return next(error);
      }
    })
    .catch((error) => {
      if (!error.statusCode) {
        error.statusCode = 500;
      }
      error.message = "Oops, something went wrong";
      return next(error);
    });
};

module.exports = {
  getEvents,
  createEvent,
  getEventById,
  updateEvent,
  deleteEvent,
  getEventAttendees,
};
