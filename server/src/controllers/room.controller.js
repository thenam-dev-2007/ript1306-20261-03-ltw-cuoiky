import Room from "../models/room.model.js";
import { createCatalogController } from "./catalog.controller.js";

const roomController = createCatalogController(Room, "rooms", ["name"]);
export const { list: listRooms, getById: getRoom, create: createRoom, update: updateRoom, remove: deleteRoom } = roomController;
