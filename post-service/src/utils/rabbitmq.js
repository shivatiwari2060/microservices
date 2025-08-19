const amqp = require("amqplib");
const logger = require("./logger");

let connection = null;
let channel = null;

const EXCHANGE_NAME = "facebook_events";

async function connectToRabbitMQ() {
  try {
    connection = await amqp.connect(process.env.RABBITMQ_URL);
    channel = await connection.createChannel();
    await channel.assertExchange(EXCHANGE_NAME, "topic", { durable: false });
    logger.info(" Connected to rabbitMQ");
    return channel;
  } catch (error) {
    logger.error("Error connecting to RabbitMQ:", error);
    throw error;
  }
}

const publishEvent = async (routingKey, message) => {
  try {
    if (!channel) {
      logger.error(
        "Channel is not initialized.Please connect to RabbitMQ first."
      );
    }
    channel.publish(
      EXCHANGE_NAME,
      routingKey,
      Buffer.from(JSON.stringify(message))
    );
    logger.info(`Event published to RabbitMQ with routing key: ${routingKey}`);
  } catch (error) {
    logger.error("Error publishing event to RabbitMQ:", error);
  }
};

module.exports = { connectToRabbitMQ, publishEvent };
