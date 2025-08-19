require("dotenv").config();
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
    logger.info("Connected to RabbitMQ");
    return channel;
  } catch (error) {
    logger.error("Error connecting to RabbitMQ:", error);
  }
}
// while consuming the event we need to pass routingKey and callback function

const consumeEvent = async (routingKey, callback) => {
  try {
    if (!channel) {
      await connectToRabbitMQ();
    }
    const queue = await channel.assertQueue("", { exclusive: true });
    await channel.bindQueue(queue.queue, EXCHANGE_NAME, routingKey);
    logger.info(`Waiting for messages in queue:${queue.queue}`);

    channel.consume(queue.queue, (msg) => {
      if (msg !== null) {
        const content = JSON.parse(msg.content.toString());
        callback(content);
        channel.ack(msg);
      }
    });
    logger.info(`Subscribed to event:${routingKey}`);
  } catch (error) {
    logger.error("Error consuming event from RabbitMQ:", error);
  }
};

module.exports = {
  connectToRabbitMQ,
  consumeEvent,
};
