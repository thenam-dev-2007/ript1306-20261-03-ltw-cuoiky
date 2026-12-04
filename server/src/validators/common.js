import Joi from "joi";

export const objectId = Joi.string().hex().length(24);

export const idParamsSchema = Joi.object({
  id: objectId.required().label("Mã (id)"),
});