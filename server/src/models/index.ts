/**
 * Importing this file registers every Mongoose model (and its indexes) once.
 * `server.ts` imports it at startup; feature modules can import models directly.
 */
export { User, type IUser, type UserDocument } from "./User.js";
export { Turf, type ITurf, type ITurfAddress, type TurfDocument } from "./Turf.js";
export { Slot, type ISlot, type SlotDocument } from "./Slot.js";
export {
  Booking,
  type IBooking,
  type BookingDocument,
} from "./Booking.js";
export {
  Payment,
  type IPayment,
  type PaymentDocument,
} from "./Payment.js";
