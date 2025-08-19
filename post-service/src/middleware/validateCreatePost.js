const Joi = require("joi");

const validateCreatePost = (data) => {
  const schema = Joi.object({
    content: Joi.string().min(5).max(200).required().trim(),
    mediaIds: Joi.array().items(Joi.string()),
  });
  return schema.validate(data);
};
module.exports = { validateCreatePost };
